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

'use strict';
const ciceroVersion = require('../package.json').version;

import JSZip from 'jszip';
import TemplateSaver from '../src/templatesaver';
import Template from '../src/template';

describe('TemplateSaver', () => {
    describe('#toArchive', () => {
        it('should save a template with a signature', async () => {
            const template = await Template.fromDirectory(
                './test/data/latedeliveryandpenalty',
            );
            template.authorSignature = {
                templateSignature: {
                    templateHash: 'hash',
                    timestamp: Date.now(),
                    signatoryCert: 'cert',
                    signature: 'sig',
                },
            };
            const buffer = await TemplateSaver.toArchive(template, undefined, undefined);
            expect(buffer).not.toBeNull();

            // Verify the signature.json exists in the archive
            const zip = await JSZip.loadAsync(buffer);
            const sigFile = zip.file('signature.json');
            expect(sigFile).not.toBeNull();

            const sigString = await sigFile.async('string');
            const sig = JSON.parse(sigString);
            expect(sig.templateSignature.signature).toBe('sig');
        });

        it('should save a template with multiple locales', async () => {
            const template = await Template.fromDirectory(
                './test/data/latedeliveryandpenalty',
            );
            template.getMetadata().getSamples().fr = 'Bonjour';
            const buffer = await TemplateSaver.toArchive(template, undefined, undefined);
            expect(buffer).not.toBeNull();

            // Verify the French sample text exists in the archive
            const zip = await JSZip.loadAsync(buffer);
            const sampleFile = zip.file('text/sample_fr.md');
            expect(sampleFile).not.toBeNull();

            const content = await sampleFile.async('string');
            expect(content).toBe('Bonjour');
        });

        it('should compress archive entries with DEFLATE', async () => {
            const template = await Template.fromDirectory(
                './test/data/latedeliveryandpenalty',
            );
            const buffer = await TemplateSaver.toArchive(template, undefined, undefined);

            // Walk the local file headers and check the compression method of each file entry
            const methods: Record<string, number> = {};
            let offset = 0;
            while (buffer.readUInt32LE(offset) === 0x04034b50) {
                const method = buffer.readUInt16LE(offset + 8);
                const compressedSize = buffer.readUInt32LE(offset + 18);
                const nameLength = buffer.readUInt16LE(offset + 26);
                const extraLength = buffer.readUInt16LE(offset + 28);
                const name = buffer.toString('utf8', offset + 30, offset + 30 + nameLength);
                methods[name] = method;
                offset += 30 + nameLength + extraLength + compressedSize;
            }
            const fileNames = Object.keys(methods).filter(name => !name.endsWith('/'));
            expect(fileNames.length).toBeGreaterThan(0);
            fileNames.forEach(name => expect(methods[name]).toBe(8)); // 8 = DEFLATE

            // The same entries stored without compression should produce a larger archive
            const zip = await JSZip.loadAsync(buffer);
            const stored = new JSZip();
            for (const name of fileNames) {
                stored.file(name, await zip.file(name).async('uint8array'));
            }
            const storedBuffer = await stored.generateAsync({ type: 'uint8array', compression: 'STORE' });
            expect(buffer.length).toBeLessThan(storedBuffer.length);
        });

        describe('file names', () => {
            // Built in memory, so other test files can't change it while it is being read
            const loadTemplate = async () => {
                const zip = new JSZip();
                zip.file('package.json', JSON.stringify({
                    name: 'file-names',
                    version: '1.0.0',
                    accordproject: { template: 'clause', cicero: `^${ciceroVersion}` },
                }));
                zip.file('text/grammar.tem.md', 'Hello {{name}}');
                zip.file('model/model.cto', 'namespace org.test@1.0.0\n@template\nconcept Hello { o String name }');
                return Template.fromArchive(await zip.generateAsync({ type: 'nodebuffer' }), { offline: true });
            };

            it('should reject a sample locale that leaves the text folder', async () => {
                const template = await loadTemplate();
                template.setSample('REPLACED', 'x/../../text/grammar.tem');
                await expect(template.toArchive('typescript')).rejects.toThrow('Invalid archive file name');
            });

            it('should reject two model files with the same base name', async () => {
                const template = await loadTemplate();
                const models = template.getModelManager();
                models.addCTOModel('namespace org.a@1.0.0\nconcept A {}', 'model/a/types.cto');
                models.addCTOModel('namespace org.b@1.0.0\nconcept B {}', 'model/b/types.cto');
                await expect(template.toArchive('typescript')).rejects.toThrow('Duplicate archive file name');
            });

            it('should reject a logic file that leaves the logic folder', async () => {
                const template = await loadTemplate();
                template.getLogicManager().addLogicFile('// code', '../../evil.ts/');
                await expect(template.toArchive('typescript')).rejects.toThrow('Invalid archive file name');
            });

            it('should reject two logic files with the same base name', async () => {
                const template = await loadTemplate();
                const logic = template.getLogicManager();
                logic.addLogicFile('// code 1', 'logic/logic.ts');
                logic.addLogicFile('// code 2', 'logic/utils/logic.ts');
                await expect(template.toArchive('typescript')).rejects.toThrow('Duplicate archive file name');
            });

            it('should save a nested logic file under logic/helper.ts', async () => {
                const template = await loadTemplate();
                template.getLogicManager().addLogicFile('// helper', 'logic/utils/helper.ts');
                const archive = await template.toArchive('typescript');
                const zip = await JSZip.loadAsync(archive);
                expect(zip.file('logic/helper.ts')).not.toBeNull();
            });
            it('should save the default sample as text/sample.md', async () => {
                const template = await loadTemplate();
                template.setSample('Hello', 'default');
                const zip = await JSZip.loadAsync(await template.toArchive('typescript'));
                expect(await zip.file('text/sample.md').async('string')).toBe('Hello');
            });
        });
    });
});
