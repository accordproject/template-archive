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

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { spawnSync } from 'child_process';
import { Template } from '@accordproject/cicero-core';

const cli = path.resolve(__dirname, '../lib/cli.js');

const fixture = path.resolve(
    __dirname,
    '../test/data/helloworldstate'
);

describe('CLI default compilation target', () => {
    let temporaryDirectory: string;
    let archive: string;

    beforeAll(async () => {
        temporaryDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'cicero-compile-default-')
        );

        archive = path.join(
            temporaryDirectory,
            'template.cta'
        );

        const template = await Template.fromDirectory(fixture);

        fs.writeFileSync(
            archive,
            await template.toArchive('es6')
        );
    }, 120000);

    afterAll(() => {
        if (temporaryDirectory) {
            fs.rmSync(temporaryDirectory, {
                recursive: true,
                force: true,
            });
        }
    });

    function compileAndReadSchema(
        templatePath: string,
        outputName: string,
        target?: string
    ): unknown {
        const output = path.join(
            temporaryDirectory,
            outputName
        );

        fs.mkdirSync(output);

        const args = [
            cli,
            'compile',
            '--template',
            templatePath,
            '--output',
            output,
        ];

        if (target !== undefined) {
            args.push('--target', target);
        }

        const result = spawnSync(
            process.execPath,
            args,
            {
                encoding: 'utf8',
                timeout: 90000,
            }
        );

        if (result.error) {
            throw result.error;
        }

        expect(result.signal).toBeNull();

        const diagnostic =
            (result.stdout || '') + '\n' +
            (result.stderr || '');

        expect(diagnostic).not.toMatch(
            /Unrecognized code generator/i
        );

        expect(result.status).toBe(0);

        const schemaPath = path.join(
            output,
            'schema.json'
        );

        expect(fs.existsSync(schemaPath)).toBe(true);

        const schema = JSON.parse(
            fs.readFileSync(schemaPath, 'utf8')
        );

        expect(schema).not.toBeNull();
        expect(typeof schema).toBe('object');
        expect(Array.isArray(schema)).toBe(false);
        expect(Object.keys(schema).length).toBeGreaterThan(0);

        return schema;
    }

    it('compiles a directory using the default target', () => {
        const schema = compileAndReadSchema(
            fixture,
            'directory-default'
        );

        const explicit = compileAndReadSchema(
            fixture,
            'directory-reference',
            'jsonschema'
        );

        expect(schema).toEqual(explicit);
    }, 120000);

    it('compiles an archive using the default target', () => {
        const schema = compileAndReadSchema(
            archive,
            'archive-default'
        );

        const explicit = compileAndReadSchema(
            archive,
            'archive-reference',
            'jsonschema'
        );

        expect(schema).toEqual(explicit);
    }, 120000);

    it('preserves explicit jsonschema directory compilation', () => {
        compileAndReadSchema(
            fixture,
            'directory-explicit',
            'jsonschema'
        );
    }, 120000);

    it('preserves explicit jsonschema archive compilation', () => {
        compileAndReadSchema(
            archive,
            'archive-explicit',
            'jsonschema'
        );
    }, 120000);
});
