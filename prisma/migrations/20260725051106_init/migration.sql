-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('INPUT_PENDING', 'INPUT_INVALID', 'ANALYZING', 'READY', 'IN_PROGRESS', 'PAUSED', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "OrgType" AS ENUM ('ENTERPRISE', 'INSTITUTION', 'GOVERNMENT', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "InterviewerStyle" AS ENUM ('COACH', 'FORMAL', 'STRESS', 'STRUCTURED');

-- CreateEnum
CREATE TYPE "InterviewPhase" AS ENUM ('SELF_INTRO', 'RESUME_DEEP_DIVE', 'COMPETENCY_ASSESSMENT', 'CANDIDATE_QUESTIONS');

-- CreateEnum
CREATE TYPE "MessageRole" AS ENUM ('INTERVIEWER', 'USER', 'SYSTEM');

-- CreateEnum
CREATE TYPE "AnalysisTaskStep" AS ENUM ('STEP_0_VALIDATE', 'STEP_1_RESUME', 'STEP_2_JD', 'STEP_4_COMPANY', 'STEP_3_MATCH', 'STEP_5_STRATEGY');

-- CreateEnum
CREATE TYPE "AnalysisTaskStatus" AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "MatchLevel" AS ENUM ('HIGH', 'MEDIUM', 'LOW', 'MISMATCHED');

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "accessToken" TEXT NOT NULL,
    "shareToken" TEXT NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'INPUT_PENDING',
    "companyName" TEXT NOT NULL,
    "department" TEXT,
    "jobTitle" TEXT NOT NULL,
    "responsibilities" JSONB NOT NULL,
    "requirements" JSONB NOT NULL,
    "jdRawText" TEXT,
    "orgType" "OrgType" NOT NULL DEFAULT 'UNKNOWN',
    "resumeFileName" TEXT,
    "resumeFileType" TEXT,
    "resumeText" TEXT,
    "interviewerStyle" "InterviewerStyle" NOT NULL DEFAULT 'COACH',
    "estimatedDurationMin" INTEGER NOT NULL DEFAULT 35,
    "language" TEXT NOT NULL DEFAULT 'zh',
    "resumeAnalysis" JSONB,
    "jobAnalysis" JSONB,
    "companyProfile" JSONB,
    "matchAnalysis" JSONB,
    "interviewStrategy" JSONB,
    "matchLevelPreview" "MatchLevel",
    "currentPhase" "InterviewPhase",
    "interviewState" JSONB,
    "consecutiveInsufficient" INTEGER NOT NULL DEFAULT 0,
    "emotionalSupportMode" BOOLEAN NOT NULL DEFAULT false,
    "reportDraft" JSONB,
    "report" JSONB,
    "reportInternal" JSONB,
    "isPartialReport" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalysisTask" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "step" "AnalysisTaskStep" NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "status" "AnalysisTaskStatus" NOT NULL DEFAULT 'PENDING',
    "result" JSONB,
    "error" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnalysisTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "role" "MessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "questionId" TEXT,
    "templateId" TEXT,
    "phase" "InterviewPhase",
    "depthLayer" TEXT,
    "competencyIds" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnswerRecord" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "questionText" TEXT NOT NULL,
    "userAnswerRaw" TEXT NOT NULL,
    "answerSummary" TEXT,
    "phase" "InterviewPhase",
    "depthReached" TEXT,
    "experienceId" TEXT,
    "templateId" TEXT,
    "competencyIds" JSONB,
    "demonstratedCompetencies" JSONB,
    "gaps" JSONB,
    "qualitySignals" JSONB,
    "contradictions" JSONB,
    "answerDurationSec" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnswerRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Session_accessToken_key" ON "Session"("accessToken");

-- CreateIndex
CREATE UNIQUE INDEX "Session_shareToken_key" ON "Session"("shareToken");

-- CreateIndex
CREATE INDEX "Session_status_idx" ON "Session"("status");

-- CreateIndex
CREATE INDEX "Session_accessToken_idx" ON "Session"("accessToken");

-- CreateIndex
CREATE INDEX "Session_shareToken_idx" ON "Session"("shareToken");

-- CreateIndex
CREATE INDEX "Session_createdAt_idx" ON "Session"("createdAt");

-- CreateIndex
CREATE INDEX "AnalysisTask_sessionId_sortOrder_idx" ON "AnalysisTask"("sessionId", "sortOrder");

-- CreateIndex
CREATE INDEX "AnalysisTask_status_idx" ON "AnalysisTask"("status");

-- CreateIndex
CREATE UNIQUE INDEX "AnalysisTask_sessionId_step_key" ON "AnalysisTask"("sessionId", "step");

-- CreateIndex
CREATE INDEX "Message_sessionId_createdAt_idx" ON "Message"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "AnswerRecord_sessionId_createdAt_idx" ON "AnswerRecord"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "AnswerRecord_questionId_idx" ON "AnswerRecord"("questionId");

-- AddForeignKey
ALTER TABLE "AnalysisTask" ADD CONSTRAINT "AnalysisTask_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnswerRecord" ADD CONSTRAINT "AnswerRecord_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;
