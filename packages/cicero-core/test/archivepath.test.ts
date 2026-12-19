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


import { safeEntryName } from '../src/archivepath';

describe('safeEntryName', () => {
    it('should keep a simple file name', () => {
        expect(safeEntryName('logic', 'logic.ts')).toBe('logic/logic.ts');
    });

    it('should keep a subfolder in the file name', () => {
        expect(safeEntryName('logic', 'utils/logic.ts')).toBe('logic/utils/logic.ts');
    });

    it('should convert backslashes to forward slashes', () => {
        expect(safeEntryName('logic', 'utils\\logic.ts')).toBe('logic/utils/logic.ts');
    });

    it('should allow double dots inside a file name', () => {
        expect(safeEntryName('logic', 'my..file.ts')).toBe('logic/my..file.ts');
    });

    // runs the same test once for each row
    it.each([
        ['parent folder', '../package.json'],
        ['Windows parent folders', '..\\..\\evil.ts'],
        ['a trailing slash', 'evil.ts/'],
        ['an empty name', ''],
        ['a current folder part', './logic.ts'],
    ])('should reject a name with %s', (_label, name) => {
        expect(() => safeEntryName('logic', name)).toThrow('Invalid archive file name');
    });
});
