import {
  AnswerResponse,
  CompanyResultsResponse,
  LeaderboardRow,
  TaskResponse,
  TaskHistoryEntry,
  User,
} from '@/types/delabel';

const IS_MOCK = process.env.NEXT_PUBLIC_MOCK === '1';

type ApiPath = `/api/${string}`;
type LoginUser = User & { wallet: string; balance: number };

async function request<T>(url: ApiPath, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Unable to reach the server.');
  return data as T;
}

export const api = {
  async login(name: string, wallet_address: string): Promise<{ user: LoginUser }> {
    return request('/api/login', {
      method: 'POST',
      body: JSON.stringify({ name, wallet_address }),
    });
  },

  async loginDemo(): Promise<{ user: LoginUser }> {
    return request('/api/login', {
      method: 'POST',
      body: JSON.stringify({ demo: true }),
    });
  },

  async getMe(user_id: number, signal?: AbortSignal): Promise<{ user: User }> {
    return request(`/api/me?user_id=${user_id}`, { signal });
  },

  async getUser(user_id: number): Promise<{ user: User; history: TaskHistoryEntry[] }> {
    return request(`/api/user?user_id=${user_id}`);
  },

  async getTask(user_id: number, excludeSampleIds: number[] = []): Promise<TaskResponse> {
    const params = new URLSearchParams({ user_id: String(user_id) });
    for (const sampleId of excludeSampleIds) {
      params.append('exclude_sample_id', String(sampleId));
    }
    const response = await request<TaskResponse>(`/api/task?${params}`);
    if (IS_MOCK && response.phase === 'work') {
      return { ...response, remaining_count: response.remaining_count ?? 30 };
    }
    return response;
  },

  async submitAnswer(
    user_id: number,
    sample_id: number,
    answer: 'A' | 'B'
  ): Promise<AnswerResponse> {
    return request('/api/answer', {
      method: 'POST',
      body: JSON.stringify({ user_id, sample_id, answer }),
    });
  },

  async resetTest(user_id: number): Promise<{ user: User }> {
    return request('/api/test/reset', {
      method: 'POST',
      body: JSON.stringify({ user_id }),
    });
  },

  async getLeaderboard(): Promise<{ users: LeaderboardRow[] }> {
    return request('/api/leaderboard');
  },

  async redeem(
    user_id: number,
    amount: number
  ): Promise<{ voucher_code: string; user: User }> {
    return request('/api/redeem', {
      method: 'POST',
      body: JSON.stringify({ user_id, amount }),
    });
  },

  async createCompany(name: string): Promise<{ company: { id: number; name: string; balance: number } }> {
    return request('/api/company/create', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  async loginCompanyWithApiKey(api_key: string): Promise<{ company: { id: number; name: string; balance: number } }> {
    return request('/api/company', {
      method: 'POST',
      body: JSON.stringify({ api_key }),
    });
  },

  async cancelCompanyTasks(
    company_id: number,
    sample_id?: number
  ): Promise<{ deleted: number; refunded: number }> {
    return request('/api/company', {
      method: 'DELETE',
      body: JSON.stringify({
        company_id,
        ...(sample_id === undefined ? { cancel_all_open: true } : { sample_id }),
      }),
    });
  },

  async fundCompany(company_id: number, amount: number): Promise<{ balance: number }> {
    return request('/api/company/fund', {
      method: 'POST',
      body: JSON.stringify({ company_id, amount }),
    });
  },

  async uploadSamples(
    company_id: number,
    samples: Array<{ text: string; option_a: string; option_b: string }>
  ): Promise<{ inserted: number }> {
    return request('/api/company/upload', {
      method: 'POST',
      body: JSON.stringify({ company_id, samples }),
    });
  },

  async getCompanyResults(company_id: number, signal?: AbortSignal): Promise<CompanyResultsResponse> {
    return request(`/api/company/results?company_id=${company_id}`, { signal });
  },
};
