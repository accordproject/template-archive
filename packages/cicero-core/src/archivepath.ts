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

/**
 * Builds a safe entry name for a file inside an archive folder.
 * @param {string} folder - the archive folder, e.g. 'logic'
 * @param {string} name - the file name to check
 * @return {string} the safe entry name, e.g. 'logic/logic.ts'
 * @throws {Error} if the name is empty or could leave the folder
 * @private
 */
export function safeEntryName(folder: string, name: string): string {
    const cleaned = name.replace(/\\/g, '/');
    const parts = cleaned.split('/');
    if (parts.some((part) => part === '' || part === '.' || part === '..')) {
        throw new Error(`Invalid archive file name: "${name}"`);
    }
    return `${folder}/${cleaned}`;
}
