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

import { Buffer } from 'buffer';
import JSZip from 'jszip';
import { safeEntryName } from './archivepath';

/**
 * A utility to persist templates to data sources.
 * @class
 * @abstract
 * @private
 */
export default class TemplateSaver {

    /**
     * Persists this template to a Cicero Template Archive (cta) file.
     * @param {Template} template - the template to persist
     * @param {string} [language] - target language for the archive
     * @param {Object} [options] - JSZip options
     * @param {Buffer} logoBuffer - Bytes data of the PNG file
     * @return {Promise<Buffer>} the zlib buffer
     */
    static async toArchive(template, language, options) {
        const metadata = language ? template.getMetadata().createTargetMetadata(language) : template.getMetadata();

        const zip = new JSZip();
        const usedNames = new Set<string>();
        const addFile = (folder: string, name: string, content) => {
            const entryName = safeEntryName(folder, name);
            if (usedNames.has(entryName)) {
                throw new Error(`Duplicate archive file name: "${entryName}"`);
            }
            usedNames.add(entryName);
            zip.file(entryName, content, options);
        };

        //save the signature if present
        if(template.authorSignature){
            zip.file('signature.json', JSON.stringify(template.authorSignature), options);
        }

        const packageFileContents = JSON.stringify(metadata.getPackageJson());
        zip.file('package.json', packageFileContents, options);

        // save the grammar
        zip.file('text/', null, Object.assign({}, options, {
            dir: true
        }));

        if (template.getTemplate()) {
            zip.file('text/grammar.tem.md', template.getTemplate(), options);
        }

        // save the README.md if present
        if (metadata.getREADME()) {
            zip.file('README.md', metadata.getREADME(), options);
        }

        // save the logo.png if present
        if (metadata.getLogo()) {
            zip.file(
                'logo.png',
                metadata.getLogo(),
                Object.assign({ binary: true }, options)
            );
        }

        // Save the sample files
        const sampleFiles = metadata.getSamples();
        if(sampleFiles){
            Object.keys(sampleFiles).forEach(function (locale) {
                let fileName;
                if(locale === 'default'){
                    fileName = 'sample.md';
                } else {
                    fileName = `sample_${locale}.md`;
                }
                addFile('text', fileName, sampleFiles[locale]);
            });
        }

        // save the request.json if present & not text-only
        if (metadata.getRequest()) {
            const requestFileContents = JSON.stringify(metadata.getRequest());
            zip.file('request.json', requestFileContents, options);
        }

        // save the sample.json if present
        if (metadata.getSampleData()) {
            zip.file('sample.json', JSON.stringify(metadata.getSampleData()), options);
        }

        const modelFiles = template.getModelManager().getModels();
        zip.file('model/', null, Object.assign({}, options, {
            dir: true
        }));
        modelFiles.forEach(function (file) {
            addFile('model', file.name, file.content);
        });

        zip.file('logic/', null, Object.assign({}, options, {
            dir: true
        }));
        const scriptFiles = template.getScriptManager().getScriptsForTarget(language);
        scriptFiles.forEach(function (file) {
            const fileIdentifier = file.getIdentifier();
            const fileName = fileIdentifier.split(/[\\/]/).pop() || fileIdentifier;
            addFile('logic', fileName, file.contents);
        });

        return zip.generateAsync({
            type: 'uint8array',
            compression: 'DEFLATE',
            compressionOptions: { level: 6 }
        }).then(result => Buffer.from(result));
    }
}
