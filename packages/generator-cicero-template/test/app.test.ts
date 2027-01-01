/*
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import assert from 'yeoman-assert';
import yo from 'yeoman-test';
import * as helpers from '../src/app/promptingHelpers';

const generate = (prompts: any) => yo
    .run(path.join(__dirname, '../generators/app'))
    .withPrompts({ templateName: 'mytemplate', ...prompts });
const readJson = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8'));

// Loads a template, drafts its sample data and sends its sample request. The engine uses
// import(), which Jest does not allow, so this runs in a separate Node.js process.
const script = `
    const { Template } = require('@accordproject/cicero-core');
    const { TemplateArchiveProcessor } = require('@accordproject/template-engine');
    const [dir] = process.argv.slice(1);
    const read = (file) => JSON.parse(require('fs').readFileSync(dir + '/' + file, 'utf8'));
    (async () => {
        const template = await Template.fromDirectory(dir, { offline: true });
        const processor = new TemplateArchiveProcessor(template);
        const model = template.getTemplateModel().getFullyQualifiedName();
        const text = await processor.draft(read('sample.json'), 'markdown', {});
        const { result } = await processor.trigger(read('sample.json'), read('request.json'));
        console.log('\\n' + JSON.stringify({ model, text, result }));
    })();
`;
const runTemplate = (dir: string) => {
    const output = execFileSync(process.execPath, ['-e', script, path.resolve(dir)], { cwd: __dirname, encoding: 'utf8' });
    return JSON.parse(output.trim().split('\n').pop() as string);
};

describe('generator-cicero-template:app', () => {

    it('creates files', async () => {
        await generate({});
        assert.file([
            './mytemplate/.gitignore',
            './mytemplate/README.md',
            './mytemplate/logic/logic.ts',
            './mytemplate/logo.png',
            './mytemplate/model/model.cto',
            './mytemplate/package.json',
            './mytemplate/request.json',
            './mytemplate/sample.json',
            './mytemplate/test/logic.test.ts',
            './mytemplate/text/grammar.tem.md',
            './mytemplate/text/sample.md',
        ]);
        assert.noFile('./mytemplate/gitignore');
    });

    it('creates a template that drafts and runs', async () => {
        await generate({ modelNamespace: 'org.acme.lease' });
        const { model, text, result } = runTemplate('./mytemplate');

        expect(model).toBe('org.acme.lease@1.0.0.MyContract');
        expect(text.trim()).toBe(fs.readFileSync('./mytemplate/text/sample.md', 'utf8').replace(/\r/g, '').trim());
        expect(result.$class).toBe('org.acme.lease@1.0.0.MyResponse');
        expect(result.output).toBe('Hello Dan World');
    });

    it.each([
        ['the default namespace', {}, 'org.example.mytemplate@1.0.0'],
        ['a namespace with a version', { modelNamespace: 'org.acme.lease@2.1.0' }, 'org.acme.lease@2.1.0'],
    ])('uses %s in every file', async (_name, prompts, expected) => {
        await generate(prompts);
        assert.fileContent('./mytemplate/model/model.cto', `namespace ${expected}\n`);
        assert.fileContent('./mytemplate/logic/logic.ts', `'${expected}.MyResponse'`);
        expect(readJson('./mytemplate/sample.json').$class).toBe(`${expected}.MyContract`);
        expect(readJson('./mytemplate/request.json').$class).toBe(`${expected}.MyRequest`);
    });

    it.each(['Ada O\'Neil', 'Ada "AO" O\'Neil', ''])('writes the author %j to package.json', async (author) => {
        await generate({ author });
        expect(readJson('./mytemplate/package.json').author).toBe(author);
    });

    describe('helpers', () => {

        it('has a good template name', async () => {
            assert(helpers.validateTemplateName('test'));
        });
        it('has a bad template name', async () => {
            const response = helpers.validateTemplateName('TEST');
            assert(typeof response === 'string');
        });
        it.each(['org.example', 'org.example.my_template@1.2.3', 'Lease'])('accepts the namespace %s', (namespace) => {
            expect(helpers.validateNamespace(namespace)).toBe(true);
        });
        it.each(['', 'org example', 'org..example', '1org', 'org.example@1', 'org.example@'])('rejects the namespace %j', (namespace) => {
            expect(typeof helpers.validateNamespace(namespace)).toBe('string');
        });

    });
});
