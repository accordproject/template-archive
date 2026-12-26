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
const template = path.resolve(
    __dirname, '../test/data/latedeliveryandpenalty'
);
const data = path.join(template, 'data.json');

describe('CLI exit status', () => {
    let tempDir: string;
    let archivePath: string;
    let invalidArchive: string;
    let invalidJson: string;
    let invalidModel: string;
    let missingData: string;
    let missingTemplate: string;

    beforeAll(async () => {
        tempDir = fs.mkdtempSync(
            path.join(os.tmpdir(), 'cicero-cli-exit-')
        );

        archivePath = path.join(tempDir, 'valid.cta');
        invalidArchive = path.join(tempDir, 'invalid.cta');
        invalidJson = path.join(tempDir, 'invalid.json');
        invalidModel = path.join(tempDir, 'invalid-model.json');
        missingData = path.join(tempDir, 'missing.json');
        missingTemplate = path.join(tempDir, 'missing-template');

        const loaded = await Template.fromDirectory(template);
        fs.writeFileSync(
            archivePath,
            await loaded.toArchive('es6')
        );

        fs.writeFileSync(invalidArchive, 'not an archive');
        fs.writeFileSync(invalidJson, '{"invalid":');
        fs.writeFileSync(invalidModel, '{}');
    });

    afterAll(() => {
        if (tempDir) {
            fs.rmSync(tempDir, {
                recursive: true,
                force: true
            });
        }
    });

    function runCli(args: string[]) {
        const result = spawnSync(
            process.execPath,
            [cli, ...args],
            {
                cwd: tempDir,
                encoding: 'utf8',
                timeout: 20000,
                maxBuffer: 8 * 1024 * 1024,
                env: process.env
            }
        );

        expect(result.error).toBeUndefined();
        expect(result.signal).toBeNull();
        expect(result.status).not.toBeNull();

        return {
            status: result.status,
            output: `${result.stdout}\n${result.stderr}`
        };
    }

    function expectFailure(
        args: string[],
        diagnostic: RegExp,
        outputPath?: string
    ) {
        const result = runCli(args);

        expect(result.output).toMatch(diagnostic);

        if (outputPath) {
            expect(fs.existsSync(outputPath)).toBe(false);
        }

        expect(result.status).toBe(1);
    }

    it.each([
        'draft',
        'archive',
        'verify',
        'compile',
        'get'
    ])('returns failure for %s with a missing template', command => {
        const outputPath = path.join(
            tempDir, `${command}-missing-output`
        );

        const args = [
            command,
            '--template',
            missingTemplate
        ];

        if (command === 'draft') {
            args.push('--data', data);
        }

        if (command !== 'verify') {
            args.push('--output', outputPath);
        }

        expectFailure(
            args,
            /ENOENT.*missing-template/i,
            command === 'verify' ? undefined : outputPath
        );
    });

    it('returns failure when the draft data file is missing', () => {
        const output = path.join(tempDir, 'missing-data.md');

        expectFailure([
            'draft',
            '--template', archivePath,
            '--data', missingData,
            '--output', output
        ], /ENOENT.*missing\.json/i, output);
    });

    it('returns failure for malformed draft JSON', () => {
        const output = path.join(tempDir, 'malformed-json.md');

        expectFailure([
            'draft',
            '--template', archivePath,
            '--data', invalidJson,
            '--output', output
        ], /JSON|Unexpected end/i, output);
    });

    it('returns failure for invalid draft model data', () => {
        const output = path.join(tempDir, 'invalid-model.md');

        expectFailure([
            'draft',
            '--template', archivePath,
            '--data', invalidModel,
            '--output', output
        ], /\$class|Invalid JSON data/i, output);
    });

    it('returns failure for an invalid template archive', () => {
        const output = path.join(tempDir, 'invalid-archive.md');

        expectFailure([
            'draft',
            '--template', invalidArchive,
            '--data', data,
            '--output', output
        ], /central directory|zip file/i, output);
    });

    it('returns failure for an unsupported compilation target', () => {
        const output = path.join(tempDir, 'unsupported-target');

        const result = runCli([
            'compile',
            '--template', archivePath,
            '--target', 'nonexistent-c6-generator',
            '--output', output
        ]);

        expect(result.output).toMatch(
            /Unrecognized code generator/
        );

        expect(fs.existsSync(output)).toBe(false);
        expect(result.status).toBe(1);
        expect(result.output).not.toMatch(/Completed\./);
    });

    it('preserves successful help exit status', () => {
        const result = runCli(['--help']);

        expect(result.output).toMatch(/cicero/i);
        expect(result.status).toBe(0);
    });

    it('preserves successful draft exit status', () => {
        const output = path.join(tempDir, 'valid-draft.md');

        const result = runCli([
            'draft',
            '--template', archivePath,
            '--data', data,
            '--output', output
        ]);

        expect(result.status).toBe(0);
        expect(fs.readFileSync(output, 'utf8')).toMatch(
            /Late Delivery and Penalty/
        );
    });

    it('preserves successful compile exit status', () => {
        const output = path.join(tempDir, 'compiled');
        fs.mkdirSync(output);

        const result = runCli([
            'compile',
            '--template', archivePath,
            '--target', 'jsonschema',
            '--output', output
        ]);

        expect(result.status).toBe(0);
        expect(result.output).toMatch(/Completed\./);
        expect(result.output).not.toMatch(/\berror\s*:/i);
        expect(fs.readdirSync(output).length).toBeGreaterThan(0);
    });

    it('preserves argument parser failure exit status', () => {
        const result = runCli([]);

        expect(result.output).toMatch(/Please specify a command/i);
        expect(result.status).toBe(1);
    });
});
