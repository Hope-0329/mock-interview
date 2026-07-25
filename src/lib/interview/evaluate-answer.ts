import type {
  AnswerQualitySignals,
  FollowUpDecision,
  InterviewState,
} from "@/lib/interview/types";
import { nextPhase } from "@/lib/interview/phase-map";
import { shouldEndPhase } from "@/lib/interview/generate-question";
import type { InterviewStrategy } from "@/lib/analysis/types";

const EMOTIONAL_PATTERNS =
  /紧张|不知道说什么|放弃|太难了|脑子空白|我不行|不会答|答不上|没思路/;

export function evaluateAnswerQuality(answer: string): AnswerQualitySignals {
  const trimmed = answer.trim();
  const wordCount = trimmed.replace(/\s/g, "").length;
  const emotional_signals: string[] = [];

  if (EMOTIONAL_PATTERNS.test(trimmed)) {
    emotional_signals.push("stress");
  }

  const hasSpecificExample =
    /具体|例如|比如|当时|结果|完成|实现|负责|项目|团队/.test(trimmed);
  const addressesCore = wordCount >= 30;
  const structureScore =
    (hasSpecificExample ? 1 : 0) +
    (/\d+|%|指标|目标|方案|步骤/.test(trimmed) ? 1 : 0) +
    (trimmed.includes("。") || trimmed.includes("\n") ? 1 : 0);

  let overall_quality: AnswerQualitySignals["overall_quality"] = "adequate";
  if (wordCount < 30 || /^不知道|跳过|没有/.test(trimmed)) {
    overall_quality = "insufficient";
  } else if (structureScore >= 2 && hasSpecificExample && wordCount >= 80) {
    overall_quality = "strong";
  } else if (structureScore >= 1 || wordCount >= 50) {
    overall_quality = "adequate";
  } else {
    overall_quality = "weak";
  }

  return {
    overall_quality,
    structure_score: structureScore,
    has_specific_example: hasSpecificExample,
    addresses_core: addressesCore,
    word_count: wordCount,
    emotional_signals,
  };
}

export function decideFollowUp(input: {
  answer: string;
  quality: AnswerQualitySignals;
  state: InterviewState;
  strategy: InterviewStrategy;
}): FollowUpDecision {
  const { quality, state, strategy, answer } = input;

  // 用户主动结束
  if (/结束|退出|不做了|先这样/.test(answer)) {
    return {
      action: "end_interview",
      reason: "user_requested_exit",
    };
  }

  // 用户请求跳题 / 换方向
  if (/换一[个道]|下一[题道个]|不想答|不会答|换个话题|换个问题|重新出|pass/i.test(answer.trim())) {
    if (shouldEndPhase(state, strategy)) {
      const np = nextPhase(state.current_phase);
      return np
        ? { action: "next_phase", reason: "user_skip_phase_complete" }
        : { action: "end_interview", reason: "user_skip_final" };
    }
    return { action: "next_topic", reason: "user_skip_question" };
  }

  // 跳过
  if (/^跳过$|^不知道$|^没有/.test(answer.trim())) {
    if (shouldEndPhase(state, strategy)) {
      const np = nextPhase(state.current_phase);
      return np
        ? { action: "next_phase", reason: "user_skip_phase_complete" }
        : { action: "end_interview", reason: "user_skip_final" };
    }
    return { action: "next_topic", reason: "user_skip" };
  }

  // 情绪感知
  if (quality.emotional_signals.length > 0) {
    return {
      action: "encourage_and_simplify",
      reason: "emotional_signal",
      encouragement: getEncouragement(state),
      next_depth_layer: "L1",
      simplify_question_type: "behavioral",
      max_follow_up_depth_override: "L1",
    };
  }

  if (state.consecutive_insufficient >= 3) {
    return {
      action: "encourage_and_simplify",
      reason: "consecutive_insufficient",
      encouragement:
        "没关系，我们换个轻松一点的方向。你可以想想任何工作中处理问题的经历。",
      next_depth_layer: "L1",
      simplify_question_type: "open",
      max_follow_up_depth_override: "L1",
    };
  }

  const depth = parseInt(state.current_depth_layer.slice(1), 10) || 0;
  const elapsed = state.elapsed_min;
  const totalMin = strategy.estimated_duration_min;
  const timeRemaining = totalMin - elapsed;

  // insufficient
  if (quality.overall_quality === "insufficient") {
    // 已追问 ≥1 次仍不足 → 换题（阶段结束则切 phase / 结束）
    if (state.follow_up_count >= 1) {
      if (shouldEndPhase(state, strategy)) {
        const np = nextPhase(state.current_phase);
        return np
          ? { action: "next_phase", reason: "insufficient_phase_done" }
          : { action: "end_interview", reason: "insufficient_end" };
      }
      return { action: "next_topic", reason: "insufficient_max_retry" };
    }
    // 首次 / 第二次 insufficient → 同层追问
    return {
      action: "follow_up",
      reason: "insufficient_retry",
      next_depth_layer: state.current_depth_layer,
      follow_up_angle: "换角度引导",
    };
  }

  // weak → 加深
  if (quality.overall_quality === "weak" && depth < 2) {
    return {
      action: "follow_up",
      reason: "weak_deepen",
      next_depth_layer: `L${depth + 1}` as FollowUpDecision["next_depth_layer"],
    };
  }

  // adequate → 条件允许时加深
  if (
    quality.overall_quality === "adequate" &&
    depth < 3 &&
    timeRemaining > totalMin * 0.5 &&
    !state.emotional_support_mode
  ) {
    return {
      action: "follow_up",
      reason: "adequate_deepen",
      next_depth_layer: `L${depth + 1}` as FollowUpDecision["next_depth_layer"],
    };
  }

  // 同方向 follow_up 过多
  if (state.follow_up_direction_count >= 3) {
    if (shouldEndPhase(state, strategy)) {
      const np = nextPhase(state.current_phase);
      return np
        ? { action: "next_phase", reason: "follow_up_limit_phase" }
        : { action: "end_interview", reason: "follow_up_limit_end" };
    }
    return { action: "next_topic", reason: "follow_up_limit" };
  }

  // 阶段完成
  if (shouldEndPhase(state, strategy)) {
    const np = nextPhase(state.current_phase);
    if (np) {
      return { action: "next_phase", reason: "phase_time_or_count" };
    }
    return { action: "end_interview", reason: "all_phases_done" };
  }

  return { action: "next_topic", reason: "default_advance" };
}

function getEncouragement(state: InterviewState): string {
  const messages = [
    "不用紧张，这是练习，没有标准答案。我们慢慢来。",
    "没关系，可以先从任何一段工作经历说起，我来引导你。",
    "放轻松，想想任何你处理过的问题或任务，简单说说就好。",
  ];
  return messages[state.consecutive_insufficient % messages.length]!;
}

export function applyDecisionToState(
  state: InterviewState,
  decision: FollowUpDecision,
  quality: AnswerQualitySignals,
): InterviewState {
  let next = { ...state, waiting_for_answer: false };
  next.elapsed_min = Math.round(
    (Date.now() - new Date(state.started_at).getTime()) / 60000,
  );

  if (quality.overall_quality === "insufficient") {
    next.consecutive_insufficient += 1;
  } else {
    next.consecutive_insufficient = 0;
  }

  if (decision.action === "encourage_and_simplify") {
    next.emotional_support_mode = true;
    next.last_encouragement = decision.encouragement;
    next.follow_up_count += 1;
    next.follow_up_direction_count += 1;
    if (decision.next_depth_layer) {
      next.current_depth_layer = decision.next_depth_layer;
    }
    return next;
  }

  if (decision.action === "follow_up") {
    next.follow_up_count += 1;
    next.follow_up_direction_count += 1;
    if (decision.next_depth_layer) {
      next.current_depth_layer = decision.next_depth_layer;
    }
    return next;
  }

  // next_topic / next_phase / end — 重置 follow_up
  next.follow_up_count = 0;
  next.follow_up_direction_count = 0;
  next.current_depth_layer = "L0";
  next.emotional_support_mode = false;

  if (decision.action === "next_phase") {
    const np = nextPhase(state.current_phase);
    if (np) {
      next = {
        ...next,
        current_phase: np,
        phase_question_count: 0,
        phase_start_times: {
          ...next.phase_start_times,
          [np]: new Date().toISOString(),
        },
      };
    }
  } else if (decision.action === "next_topic") {
    next.phase_question_count += 1;
  } else if (decision.action === "end_interview") {
    // 状态在 orchestrator 中更新 session status
  }

  return next;
}

export function summarizeAnswer(answer: string, maxLen = 200): string {
  const trimmed = answer.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return trimmed.slice(0, maxLen) + "…";
}
