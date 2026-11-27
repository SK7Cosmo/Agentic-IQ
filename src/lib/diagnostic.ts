export const diagnostic = {
  concept: 'LLM vs AI Agent',
  module: 'Agent Fundamentals',
  prompt: 'Why does an autonomous AI agent require tools and decision-making capabilities, rather than relying solely on next-token text prediction?',
  calibration: {
    question: 'Which of the following BEST distinguishes an autonomous AI Agent from a standard Large Language Model?',
    options: [
      'An AI agent has direct internet access and executes web browser searches.',
      'An AI agent utilizes goal-directed reasoning loops, autonomous tool invocation, and multi-step plan execution.',
      'An AI agent generates significantly longer, higher-token responses.',
      'An AI agent is pre-trained on larger datasets than general-purpose LLMs.',
    ],
  },
};

export type Evaluation = {
  concept: string;
  score: number;
  confidence: number;
  understanding_level: 'beginner' | 'developing' | 'proficient' | 'mastered';
  correct_points: string[];
  missing_points: string[];
  misconceptions: { statement: string; explanation: string }[];
  feedback: string;
  recommended_action: string;
  status?: 'uncertain';
};
