export type Role = 'product' | 'engineering' | 'qa' | 'design' | 'ai';
export type Option = { id: string; label: string };
export type Decision = { optionId: string; label: string; reason?: string; by: string; at: string; unanimous?: boolean };
export type Situation = { id: string; title: string; situation: string; quote: string; options: Option[]; decision?: Decision };
/** Answers map a situation id to an option id, or to "own:<text>" when none of the options fit. */
export type Answers = Record<string, string>;
export type Reading = { readerId: string; name: string; role: Role; avatar?: string; answers: Answers; at: string; sample?: boolean; recorded?: boolean };
export type Status = 'reading' | 'revealed' | 'agreed';
export type Check = {
  issueId: string; issueKey: string; status: Status; situations: Situation[];
  textHash: string; createdAt: string; revealedAt?: string; agreedAt?: string;
  readings?: Reading[];
  aiAfter?: { answers: Answers; at: string };
  sample?: boolean;
};
