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

import { Template } from '@accordproject/cicero-core';
import { Commands } from './commands';

const fixture = path.resolve(
    __dirname,
    '../test/data/latedeliveryandpenalty'
);

describe('draft archive sample data', () => {
    let temporaryDirectory: string;
    let archivePath: string;
    let archiveWithoutData: string;
    let externalDataPath: string;
    let malformedDataPath: string;
    let directoryWithSample: string;

    beforeAll(async () => {
        temporaryDirectory = fs.mkdtempSync(
            path.join(os.tmpdir(), 'cicero-draft-')
        );

        const template = await Template.fromDirectory(fixture);
        const sampleData = template.getMetadata().getSampleData();

        expect(sampleData).not.toBeNull();

        archivePath = path.join(
            temporaryDirectory,
            'with-sample.cta'
        );

        fs.writeFileSync(
            archivePath,
            await template.toArchive('es6')
        );

        const reloaded = await Template.fromArchive(
            fs.readFileSync(archivePath)
        );

        expect(
            reloaded.getMetadata().getSampleData()
        ).toEqual(sampleData);

        const externalData = {
            ...sampleData,
            penaltyPercentage: 8
        };

        externalDataPath = path.join(
            temporaryDirectory,
            'external-data.json'
        );

        fs.writeFileSync(
            externalDataPath,
            JSON.stringify(externalData)
        );

        malformedDataPath = path.join(
            temporaryDirectory,
            'malformed.json'
        );

        fs.writeFileSync(malformedDataPath, '{"invalid":');

        directoryWithSample = path.join(
            temporaryDirectory,
            'directory-with-sample'
        );

        fs.cpSync(fixture, directoryWithSample, {
            recursive: true
        });

        fs.writeFileSync(
            path.join(directoryWithSample, 'sample.json'),
            JSON.stringify(externalData)
        );

        template.getMetadata().setSampleData(null);

        archiveWithoutData = path.join(
            temporaryDirectory,
            'without-sample.cta'
        );

        fs.writeFileSync(
            archiveWithoutData,
            await template.toArchive('es6')
        );

        const reloadedWithoutData = await Template.fromArchive(
            fs.readFileSync(archiveWithoutData)
        );

        expect(
            reloadedWithoutData.getMetadata().getSampleData()
        ).toBeNull();
    });

    afterAll(() => {
        if (temporaryDirectory) {
            fs.rmSync(temporaryDirectory, {
                recursive: true,
                force: true
            });
        }
    });

    async function draft(templatePath: string, dataPath?: string) {
        const args = Commands.validateDraftArgs({
            _: ['draft'],
            template: templatePath,
            ...(dataPath === undefined ? {} : { data: dataPath })
        });

        return Commands.draft(
            args.template,
            args.data,
            null,
            'markdown',
            null,
            {}
        );
    }

    it('drafts an archive using embedded sample data', async () => {
        const expected = await draft(fixture);
        const result = await draft(archivePath);

        expect(result).toEqual(expected);
        expect(result).toContain('Late Delivery and Penalty');
    });

    it('reports missing embedded sample data with a data argument hint', async () => {
        await expect(
            draft(archiveWithoutData)
        ).rejects.toThrow(/sample data.*--data/i);
    });

    it('prefers explicit data over embedded sample data', async () => {
        const expected = await draft(fixture, externalDataPath);
        const baseline = await draft(fixture);
        const result = await draft(archivePath, externalDataPath);

        expect(result).toEqual(expected);
        expect(result).not.toEqual(baseline);
    });

    it('accepts explicit data for archives without embedded samples', async () => {
        const expected = await draft(fixture, externalDataPath);
        const result = await draft(
            archiveWithoutData,
            externalDataPath
        );

        expect(result).toEqual(expected);
    });

    it('does not silently replace malformed explicit data', async () => {
        await expect(
            draft(archivePath, malformedDataPath)
        ).rejects.toThrow(SyntaxError);
    });

    it('preserves directory data.json fallback', async () => {
        const expected = await draft(
            fixture,
            path.join(fixture, 'data.json')
        );

        expect(await draft(fixture)).toEqual(expected);
    });

    it('preserves directory sample.json precedence', async () => {
        const expected = await draft(fixture, externalDataPath);
        const baseline = await draft(fixture);

        expect(await draft(directoryWithSample)).toEqual(expected);
        expect(expected).not.toEqual(baseline);
    });
});
