import { describe, expect, it } from 'vitest';
import { aboutQuestion, firstSentence, questionParts } from '../src/query/compact.js';

describe('ask: flows and concepts about the question', () => {
  it('drops a flow that shares only a generic word with the question', () => {
    const q = 'I want to add a new purpose to Stock Entry with its own behaviour on submit. What do I have to change?';
    expect(aboutQuestion('Submit Purchase Invoice', q)).toBe(false);
    expect(aboutQuestion('Submit Payment Entry', q)).toBe(false);
  });

  it('keeps a flow named after what the question asks', () => {
    const q = 'When a Payment Entry against a Sales Invoice is submitted, how does the outstanding amount get updated?';
    expect(aboutQuestion('Submit Payment Entry', q)).toBe(true);
    expect(aboutQuestion('Stock Reservation', 'How is stock reserved against a Sales Order?')).toBe(true);
  });

  it('drops a name made only of generic words', () => {
    expect(aboutQuestion('Create document', 'How do I create a document?')).toBe(false);
  });
});

describe('ask: summaries as pointers', () => {
  it('keeps the first sentence', () => {
    expect(firstSentence('Posts the GL entries. It also checks frozen periods.')).toBe('Posts the GL entries.');
  });

  it('does not split on dots inside identifiers', () => {
    expect(firstSentence('Calls erpnext.stock.utils.get_bin on submit. Then more.')).toBe('Calls erpnext.stock.utils.get_bin on submit.');
  });

  it('shortens a long first sentence', () => {
    expect(firstSentence('a '.repeat(200), 40).length).toBeLessThanOrEqual(41);
  });
});

describe('ask: questions with several parts', () => {
  it('splits a question into its parts', () => {
    const q = 'How do Serial and Batch Bundles work across stock transactions: where are they created, how are they posted with the stock ledger, and how is their valuation computed?';
    expect(questionParts(q)).toHaveLength(4);
  });

  it('leaves a one-part question whole', () => {
    expect(questionParts('Where is the user password hashed?')).toEqual([]);
  });
});
