import { createHash } from 'node:crypto';

/** Content hash stored on file nodes to spot changes (`sha256:<hex>`). */
export const sha256 = (text: string): string => `sha256:${createHash('sha256').update(text).digest('hex')}`;
