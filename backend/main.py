"""
Enterprise RAG Q&A System - FastAPI Backend
Author: Shaunak Deshmukh
Stack: FastAPI · LangChain · OpenAI · Pinecone · RAGAS
"""

import os
import time
import uuid
from typing import Optional
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

# LangChain
from langchain_openai import ChatOpenAI, OpenAIEmbeddings
from langchain_pinecone import PineconeVectorStore
from langchain.chains import RetrievalQAWithSourcesChain
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_community.document_loaders import (
    PyPDFLoader, WebBaseLoader, TextLoader
)
from langchain.schema import Document

# Pinecone
from pinecone import Pinecone, ServerlessSpec

# Evaluation
from ragas import evaluate
from ragas.metrics import faithfulness, answer_relevancy, context_recall
from datasets import Dataset

import tempfile
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Enterprise RAG Q&A API",
    description="Production RAG pipeline with LangChain, Pinecone, and OpenAI",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Config ─────────────────────────────────────────────────────────────────
OPENAI_API_KEY   = os.getenv("OPENAI_API_KEY")
PINECONE_API_KEY = os.getenv("PINECONE_API_KEY")
INDEX_NAME       = os.getenv("PINECONE_INDEX", "rag-enterprise")
EMBEDDING_MODEL  = "text-embedding-3-small"
LLM_MODEL        = "gpt-4o"

# ── Init clients ───────────────────────────────────────────────────────────
embeddings = OpenAIEmbeddings(
    model=EMBEDDING_MODEL,
    openai_api_key=OPENAI_API_KEY
)

llm = ChatOpenAI(
    model=LLM_MODEL,
    temperature=0,
    openai_api_key=OPENAI_API_KEY,
    max_tokens=1024
)

def get_pinecone_index():
    """Initialize Pinecone index, create if not exists."""
    pc = Pinecone(api_key=PINECONE_API_KEY)
    existing = [i.name for i in pc.list_indexes()]
    if INDEX_NAME not in existing:
        pc.create_index(
            name=INDEX_NAME,
            dimension=1536,
            metric="cosine",
            spec=ServerlessSpec(cloud="aws", region="us-east-1")
        )
        logger.info(f"Created Pinecone index: {INDEX_NAME}")
    return pc.Index(INDEX_NAME)

def get_vectorstore():
    return PineconeVectorStore(
        index=get_pinecone_index(),
        embedding=embeddings,
        text_key="text"
    )

# ── Text splitting ─────────────────────────────────────────────────────────
splitter = RecursiveCharacterTextSplitter(
    chunk_size=800,
    chunk_overlap=150,
    separators=["\n\n", "\n", ". ", " ", ""]
)

# ── Models ────────────────────────────────────────────────────────────────
class QueryRequest(BaseModel):
    question: str
    top_k: int = 5
    session_id: Optional[str] = None

class IngestURLRequest(BaseModel):
    url: str
    namespace: Optional[str] = "default"

class QueryResponse(BaseModel):
    answer: str
    sources: list[dict]
    latency_ms: float
    tokens_used: int
    session_id: str

class EvalRequest(BaseModel):
    questions: list[str]
    ground_truths: list[str]

# ── Routes ────────────────────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {"status": "ok", "model": LLM_MODEL, "index": INDEX_NAME}


@app.post("/ingest/pdf")
async def ingest_pdf(file: UploadFile = File(...), namespace: str = "default"):
    """Upload and ingest a PDF into the vector store."""
    if not file.filename.endswith(".pdf"):
        raise HTTPException(400, "Only PDF files supported")

    with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp:
        tmp.write(await file.read())
        tmp_path = tmp.name

    try:
        loader = PyPDFLoader(tmp_path)
        docs = loader.load()

        # Enrich metadata
        for doc in docs:
            doc.metadata.update({
                "source": file.filename,
                "namespace": namespace,
                "ingested_at": time.strftime("%Y-%m-%dT%H:%M:%SZ")
            })

        chunks = splitter.split_documents(docs)
        vectorstore = get_vectorstore()
        vectorstore.add_documents(chunks, namespace=namespace)

        logger.info(f"Ingested {len(chunks)} chunks from {file.filename}")
        return {
            "status": "success",
            "filename": file.filename,
            "chunks_ingested": len(chunks),
            "pages": len(docs),
            "namespace": namespace
        }
    except Exception as e:
        raise HTTPException(500, f"Ingestion failed: {str(e)}")


@app.post("/ingest/url")
async def ingest_url(req: IngestURLRequest):
    """Ingest content from a public URL."""
    try:
        loader = WebBaseLoader(req.url)
        docs = loader.load()

        for doc in docs:
            doc.metadata.update({
                "source": req.url,
                "namespace": req.namespace,
                "ingested_at": time.strftime("%Y-%m-%dT%H:%M:%SZ")
            })

        chunks = splitter.split_documents(docs)
        vectorstore = get_vectorstore()
        vectorstore.add_documents(chunks, namespace=req.namespace)

        return {
            "status": "success",
            "url": req.url,
            "chunks_ingested": len(chunks),
            "namespace": req.namespace
        }
    except Exception as e:
        raise HTTPException(500, f"URL ingestion failed: {str(e)}")


@app.post("/query", response_model=QueryResponse)
async def query(req: QueryRequest):
    """Query the RAG pipeline and return cited answer."""
    t0 = time.perf_counter()
    session_id = req.session_id or str(uuid.uuid4())

    try:
        vectorstore = get_vectorstore()
        retriever = vectorstore.as_retriever(
            search_type="mmr",          # Maximal Marginal Relevance for diversity
            search_kwargs={"k": req.top_k, "fetch_k": req.top_k * 3}
        )

        chain = RetrievalQAWithSourcesChain.from_chain_type(
            llm=llm,
            chain_type="stuff",
            retriever=retriever,
            return_source_documents=True,
            chain_type_kwargs={
                "prompt_template": """You are an expert enterprise assistant. 
Answer the question based ONLY on the provided context. 
If the answer is not in the context, say "I don't have enough information to answer that."
Always cite your sources.

Context: {summaries}
Question: {question}
Answer:"""
            }
        )

        result = chain.invoke({"question": req.question})
        latency = (time.perf_counter() - t0) * 1000

        sources = []
        seen = set()
        for doc in result.get("source_documents", []):
            src = doc.metadata.get("source", "Unknown")
            if src not in seen:
                seen.add(src)
                sources.append({
                    "source": src,
                    "page": doc.metadata.get("page", "N/A"),
                    "snippet": doc.page_content[:200] + "..."
                })

        logger.info(f"Query answered in {latency:.0f}ms | session={session_id}")

        return QueryResponse(
            answer=result["answer"],
            sources=sources,
            latency_ms=round(latency, 2),
            tokens_used=result.get("usage_metadata", {}).get("total_tokens", 0),
            session_id=session_id
        )
    except Exception as e:
        raise HTTPException(500, f"Query failed: {str(e)}")


@app.post("/evaluate")
async def run_evaluation(req: EvalRequest):
    """
    Run RAGAS evaluation on a set of questions + ground truths.
    Returns faithfulness, answer_relevancy, context_recall scores.
    """
    try:
        vectorstore = get_vectorstore()
        retriever = vectorstore.as_retriever(search_kwargs={"k": 4})

        answers, contexts = [], []
        for q in req.questions:
            docs = retriever.get_relevant_documents(q)
            ctx = [d.page_content for d in docs]
            contexts.append(ctx)

            chain = RetrievalQAWithSourcesChain.from_chain_type(
                llm=llm, chain_type="stuff", retriever=retriever
            )
            res = chain.invoke({"question": q})
            answers.append(res["answer"])

        dataset = Dataset.from_dict({
            "question": req.questions,
            "answer": answers,
            "contexts": contexts,
            "ground_truth": req.ground_truths
        })

        scores = evaluate(
            dataset,
            metrics=[faithfulness, answer_relevancy, context_recall]
        )

        return {
            "faithfulness": round(scores["faithfulness"], 3),
            "answer_relevancy": round(scores["answer_relevancy"], 3),
            "context_recall": round(scores["context_recall"], 3),
            "num_questions": len(req.questions)
        }
    except Exception as e:
        raise HTTPException(500, f"Evaluation failed: {str(e)}")


@app.get("/stats")
async def index_stats():
    """Return Pinecone index statistics."""
    try:
        index = get_pinecone_index()
        stats = index.describe_index_stats()
        return {
            "total_vectors": stats.total_vector_count,
            "namespaces": dict(stats.namespaces),
            "dimension": stats.dimension
        }
    except Exception as e:
        raise HTTPException(500, str(e))
