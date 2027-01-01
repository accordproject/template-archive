import { readFileSync } from 'fs';
import { beforeAll, expect, test } from 'vitest';
import { Template } from '@accordproject/cicero-core';
import { TemplateArchiveProcessor } from '@accordproject/template-engine';

const readJson = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const data = readJson('sample.json');
let processor: any;

beforeAll(async () => {
    const template: any = await Template.fromDirectory('.', { offline: true } as any);
    processor = new TemplateArchiveProcessor(template);
}, 60000);

test('drafts the text in sample.md', async () => {
    const text = await processor.draft(data, 'markdown', {});
    expect(text.trim()).toBe(readFileSync('text/sample.md', 'utf8').replace(/\r/g, '').trim());
});

test('responds to a request', async () => {
    const response = await processor.trigger(data, readJson('request.json'));
    expect(response.result.output).toBe('Hello Dan World');
}, 60000);
