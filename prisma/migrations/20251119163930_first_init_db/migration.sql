-- CreateEnum
CREATE TYPE "BuilderStackType" AS ENUM ('FRONTEND_ONLY', 'BACKEND_ONLY', 'FULLSTACK', 'MOBILE', 'DESKTOP');

-- CreateEnum
CREATE TYPE "BuilderProjectStatus" AS ENUM ('PLANNING', 'DESIGNING', 'CODING', 'TESTING', 'REVIEWING', 'DEPLOYING', 'COMPLETED', 'PAUSED', 'ERROR');

-- CreateEnum
CREATE TYPE "BuilderMessageRole" AS ENUM ('USER', 'AGENT', 'SYSTEM');

-- CreateEnum
CREATE TYPE "BuilderAgentType" AS ENUM ('PLANNER', 'TASK', 'CODE', 'UX', 'INFRA', 'SUGGEST', 'TEST', 'DOC', 'REVIEW', 'MEMORY');

-- CreateEnum
CREATE TYPE "BuilderFileStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'NEEDS_UPDATE', 'DEPRECATED');

-- CreateEnum
CREATE TYPE "BuilderAgentStatus" AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "BuilderLogLevel" AS ENUM ('DEBUG', 'INFO', 'WARN', 'ERROR', 'CRITICAL');

-- CreateTable
CREATE TABLE "builder_projects" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "prompt" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "stackType" "BuilderStackType" NOT NULL DEFAULT 'FULLSTACK',
    "framework" TEXT NOT NULL DEFAULT 'nextjs',
    "language" TEXT NOT NULL DEFAULT 'typescript',
    "status" "BuilderProjectStatus" NOT NULL DEFAULT 'PLANNING',
    "progress" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "builder_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "builder_contexts" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "requirements" TEXT,
    "design" TEXT,
    "tasks" TEXT,
    "summary" TEXT,
    "architecture" TEXT,
    "dependencies" JSONB,
    "embeddings" JSONB,
    "tokensUsed" INTEGER NOT NULL DEFAULT 0,
    "lastUpdateBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "builder_contexts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "builder_snapshots" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "version" TEXT NOT NULL,
    "fileTree" JSONB NOT NULL,
    "context" JSONB NOT NULL,
    "agentState" JSONB NOT NULL,
    "filesCount" INTEGER NOT NULL DEFAULT 0,
    "linesOfCode" INTEGER NOT NULL DEFAULT 0,
    "tokensUsed" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT NOT NULL,

    CONSTRAINT "builder_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "builder_conversations" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "role" "BuilderMessageRole" NOT NULL,
    "agentType" "BuilderAgentType",
    "content" TEXT NOT NULL,
    "metadata" JSONB,
    "snapshotId" TEXT,
    "parentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "builder_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "builder_files" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "extension" TEXT NOT NULL,
    "size" INTEGER NOT NULL DEFAULT 0,
    "content" TEXT NOT NULL,
    "encoding" TEXT NOT NULL DEFAULT 'utf-8',
    "generatedBy" "BuilderAgentType" NOT NULL,
    "lastEditBy" "BuilderAgentType",
    "isGenerated" BOOLEAN NOT NULL DEFAULT true,
    "status" "BuilderFileStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "builder_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "builder_agent_runs" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "agentType" "BuilderAgentType" NOT NULL,
    "runId" TEXT NOT NULL,
    "input" JSONB NOT NULL,
    "output" JSONB,
    "prompt" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "duration" INTEGER,
    "tokensUsed" INTEGER NOT NULL DEFAULT 0,
    "cost" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "BuilderAgentStatus" NOT NULL DEFAULT 'RUNNING',
    "error" TEXT,
    "triggeredBy" TEXT,
    "parentRunId" TEXT,

    CONSTRAINT "builder_agent_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "builder_logs" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "level" "BuilderLogLevel" NOT NULL DEFAULT 'INFO',
    "message" TEXT NOT NULL,
    "metadata" JSONB,
    "source" TEXT NOT NULL,
    "agentRunId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "builder_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "builder_projects_companyId_key" ON "builder_projects"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "builder_contexts_projectId_key" ON "builder_contexts"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "builder_files_projectId_path_key" ON "builder_files"("projectId", "path");

-- AddForeignKey
ALTER TABLE "builder_contexts" ADD CONSTRAINT "builder_contexts_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "builder_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "builder_snapshots" ADD CONSTRAINT "builder_snapshots_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "builder_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "builder_conversations" ADD CONSTRAINT "builder_conversations_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "builder_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "builder_files" ADD CONSTRAINT "builder_files_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "builder_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "builder_agent_runs" ADD CONSTRAINT "builder_agent_runs_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "builder_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "builder_logs" ADD CONSTRAINT "builder_logs_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "builder_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
