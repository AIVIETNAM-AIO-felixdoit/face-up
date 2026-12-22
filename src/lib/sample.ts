import type { Answers, Role, Situation } from './types';

export const SAMPLE_SUMMARY = 'Customers can cancel their plan anytime';
const p = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const li = (text: string) => ({ type: 'listItem', content: [p(text)] });
export const SAMPLE_DESCRIPTION = { type: 'doc', version: 1, content: [
  p('As a customer, I want to cancel my plan from the billing page so that I do not have to email support.'),
  p('We sell two plans: monthly at $12 and yearly at $120, paid upfront.'),
  { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Acceptance criteria' }] },
  { type: 'bulletList', content: [
    li('Customers can cancel anytime from the billing page.'),
    li('Cancelling takes effect right away and the customer gets a confirmation email.'),
    li('Customers are only charged for what they use.'),
    li('Customer data is kept in case they come back.'),
  ] },
] };

/**
 * Situations and AI answers recorded from a real Rovo run on the sample ticket, word for word. Only the order changed.
 * The two people are invented, and the app labels them as sample readers.
 */
const options = (...labels: string[]) => labels.map((label, i) => ({ id: 'abcd'[i], label }));
export const SAMPLE_SITUATIONS: Situation[] = [
  {
    id: 's1', title: 'Yearly plan cancellation after 6 months',
    situation: 'A customer pays $120 for a year and cancels after exactly 6 months. What happens?',
    quote: 'Cancelling takes effect right away and the customer gets a confirmation email.',
    options: options('Access ends immediately and they get a $60 refund.', 'Access ends immediately and they get $60 credit for future use.', 'Access continues for 6 months with no refund.', 'Access ends immediately with no refund.'),
  },
  {
    id: 's2', title: 'Monthly plan cancellation mid-month',
    situation: 'A customer on the $12 monthly plan cancels on day 10 of their billing cycle. What happens?',
    quote: 'Customers are only charged for what they use.',
    options: options('Access ends immediately and they get a $8 refund.', 'Access ends immediately and they get $8 credit for future use.', 'Access continues until the end of the month with no refund.', 'Access ends immediately with no refund.'),
  },
  {
    id: 's3', title: 'Data retention duration',
    situation: 'A customer cancels their plan. How long is their data kept?',
    quote: 'Customer data is kept in case they come back.',
    options: options('Data is kept for 30 days then deleted.', 'Data is kept for 1 year then deleted.', 'Data is kept indefinitely.', 'Data is kept until the customer requests deletion.'),
  },
];
export const SAMPLE_READERS: { id: string; name: string; role: Role; answers: Answers }[] = [
  { id: 'sample-maya', name: 'Maya', role: 'product', answers: { s1: 'c', s2: 'c', s3: 'c' } },
  { id: 'sample-tom', name: 'Tom', role: 'qa', answers: { s1: 'b', s2: 'c', s3: 'c' } },
];
export const SAMPLE_AI: Answers = { s1: 'a', s2: 'a', s3: 'c' };
