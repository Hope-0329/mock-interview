import fs from "node:fs/promises";
import path from "node:path";
import YAML from "yaml";

const root = process.cwd();

export async function loadYaml<T>(filename: string): Promise<T> {
  const filePath = path.join(root, filename);
  const raw = await fs.readFile(filePath, "utf8");
  return YAML.parse(raw) as T;
}

export async function loadCompetencyTags() {
  return loadYaml<import("@/types/competency").CompetencyTagsFile>(
    "competency_tags.yaml",
  );
}

export async function loadQuestionBank() {
  return loadYaml<import("@/types/question-bank").QuestionBankFile>(
    "question_bank.yaml",
  );
}
