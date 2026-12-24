import type { Question } from '../core/mytho';
import faits from './data/faits.json';
import potins from './data/potins.json';

export const QUESTIONS: Question[] = [...(faits as Question[]), ...(potins as Question[])];
