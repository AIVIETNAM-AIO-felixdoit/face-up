import test from 'node:test';
import assert from 'node:assert/strict';
import { gateResult, groupReadings, hashText, parseAnswers, parseSituations, reveal } from '../src/lib/logic';
import { adfToText, withAgreement, withoutAgreement } from '../src/lib/adf';
import { SAMPLE_AI, SAMPLE_DESCRIPTION, SAMPLE_READERS, SAMPLE_SITUATIONS, SAMPLE_SUMMARY } from '../src/lib/sample';

const TICKET = 'Cancel plan\nCustomers can cancel anytime. We don’t charge for unused time.';
const good = [{ title: 'Yearly refund', situation: 'Paid $120, cancels after 3 months. What happens?', quote: "We don't charge  for unused time.", options: ['Refund $90', 'No refund'] }];
const parsed = () => parseSituations(JSON.stringify(good), TICKET).situations;
const reading = (id: string, a: string) => ({ readerId: id, name: id, role: 'qa' as const, answers: { s1: a }, at: '1' });
const check = () => ({ issueId: '1', issueKey: 'A-1', status: 'reading' as const, situations: parsed(), textHash: 'x', createdAt: '1' });

test('accepts a real quote despite curly quotes, spacing and a code fence', () => {
  assert.deepEqual(parseSituations('```json\n' + JSON.stringify(good) + '\n```', TICKET).errors, []);
});
test('rejects an invented quote, too few options, duplicates and bad JSON', () => {
  const bad = (o: object) => parseSituations(JSON.stringify([{ ...good[0], ...o }]), TICKET);
  assert.match(bad({ quote: 'Refunds are instant' }).errors[0], /not in the ticket/);
  assert.equal(bad({ quote: 'Refunds are instant' }).situations.length, 0);
  assert.match(bad({ options: ['One'] }).errors[0], /2 to 4/);
  assert.match(bad({ options: ['Same', 'same '] }).errors[0], /same thing/);
  assert.equal(parseSituations('nope', TICKET).errors.length, 1);
  assert.equal(parseSituations('[]', TICKET).errors.length, 1);
});
test('answers must be a listed option or own text', () => {
  assert.deepEqual(parseAnswers('{"s1":"b"}', parsed()).answers, { s1: 'b' });
  assert.deepEqual(parseAnswers({ s1: 'own: Ask support ' }, parsed()).answers, { s1: 'own:Ask support' });
  assert.equal(parseAnswers({ s1: 'z' }, parsed()).errors.length, 1);
  assert.equal(parseAnswers({}, parsed()).errors.length, 1);
  assert.equal(parseAnswers({ s1: 'own:  ' }, parsed()).errors.length, 1);
});
test('groups the same answers, biggest first', () => {
  const g = groupReadings(parsed()[0], [reading('x', 'a'), reading('y', 'b'), reading('z', 'b')]);
  assert.deepEqual(g.map((x) => x.readers.length), [2, 1]);
});
test('revealing settles only what everyone read the same way', () => {
  assert.equal(reveal(check(), [reading('x', 'a'), reading('y', 'b')], '2').status, 'revealed');
  const same = reveal(check(), [reading('x', 'a'), reading('y', 'a')], '2');
  assert.equal(same.status, 'agreed');
  assert.equal(same.situations[0].decision?.unanimous, true);
});
test('gate opens only on a current agreement', () => {
  assert.equal(gateResult(undefined, undefined).result, false);
  assert.equal(gateResult(check(), undefined).result, false);
  const split = reveal(check(), [reading('x', 'a'), reading('y', 'b')], '2');
  assert.match(gateResult(split, undefined).errorMessage!, /Yearly refund/);
  const agreed = reveal(check(), [reading('x', 'a'), reading('y', 'a')], '2');
  assert.equal(gateResult(agreed, 'x').result, true);
  assert.equal(gateResult(agreed, 'changed').result, false);
});
test('writing the agreement twice leaves one panel and does not change the ticket hash', () => {
  const agreed = reveal(check(), [reading('x', 'a'), reading('y', 'a')], '2').situations;
  const once = withAgreement(SAMPLE_DESCRIPTION as any, agreed);
  const twice = withAgreement(once, agreed);
  assert.deepEqual(once, twice);
  assert.match(adfToText(twice), /Refund \$90/);
  assert.equal(hashText(adfToText(withoutAgreement(twice))), hashText(adfToText(SAMPLE_DESCRIPTION as any)));
});
test('the sample ticket passes the same checks as a live one', { skip: !SAMPLE_SITUATIONS.length }, () => {
  const text = SAMPLE_SUMMARY + '\n' + adfToText(SAMPLE_DESCRIPTION as any);
  assert.deepEqual(parseSituations(JSON.stringify(SAMPLE_SITUATIONS), text).errors, []);
  for (const a of [SAMPLE_AI, ...SAMPLE_READERS.map((r) => r.answers)]) assert.deepEqual(parseAnswers(a, SAMPLE_SITUATIONS).errors, []);
});
