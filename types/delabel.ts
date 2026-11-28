export type Tier = 'newbie' | 'trusted';

export interface User {
  id: number;
  name: string;
  wallet_address: string;
  tier: Tier;
  score: number;
  answered_count: number;
  streak: number;
  solo_streak?: number;
  total_earned: number;
  redeemed: number;
  test_passed_at: string | null;
  unlocked_balance?: number;
  held_balance?: number;
}

export interface TaskHistoryEntry {
  id: number;
  prompt_text: string;
  chosen_label: 'A' | 'B';
  amount_sol: number;
  payout_status: 'Unlocked' | 'Audit Hold' | 'Pending Consensus' | 'Slashed';
  created_at: string;
}

export interface Task {
  sample_id: number;
  text: string;
  option_a: string;
  option_b: string;
  kind?: 'test' | 'honeypot' | 'audit' | 'solo' | 'consensus';
}

export interface TaskResponse {
  task: Task | null;
  phase: 'test' | 'work';
  test_progress?: { done: number; total: number };
  remaining?: number;
  remaining_count?: number;
}

export interface AnswerResponse {
  accepted: true;
  reward: {
    status: 'paid' | 'held' | 'pending' | 'none';
    amount: number;
    tx_signature: string | null;
  };
  user: User;
  audit_escrow_unlocked?: boolean;
  test_result?: {
    finished: boolean;
    correct: number;
    total: number;
    passed: boolean;
  };
}

export interface LeaderboardRow {
  rank: number;
  user_id: number;
  name: string;
  display: string;
  tier: Tier;
  score: number;
  answered_count: number;
  streak: number;
  total_earned: number;
}

export interface CompanySample {
  id: number;
  text: string;
  mode: 'triple' | 'single' | null;
  status: 'open' | 'approved' | 'flagged';
  final_label: 'A' | 'B' | null;
  confidence: number | null;
  assignment_count?: number;
}

export interface CompanyResultsResponse {
  balance: number;
  stats: {
    total: number;
    approved: number;
    open: number;
    flagged: number;
  };
  samples: CompanySample[];
}
