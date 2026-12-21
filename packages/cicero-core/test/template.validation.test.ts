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

import Template from '../src/template';

describe('Template validation completion (#978)', () => {

    async function createTemplate() {
        return Template.fromDirectory(
            './test/data/helloworldstate',
            { offline: true }
        );
    }

    it('preserves synchronous offline validation', async () => {
        const template = await createTemplate();

        expect(template.validate({ offline: true }))
            .toBeUndefined();
    });

    it('throws synchronously for an invalid offline model', async () => {
        const template = await createTemplate();

        template.getModelManager().addCTOModel(
            `namespace qualification@1.0.0
             concept Record {
                 o MissingType value
             }`,
            'qualification.cto',
            true
        );

        expect(() => template.validate({ offline: true }))
            .toThrow(/MissingType/);
    });

    it('exposes completion of online model resolution', async () => {
        const template = await createTemplate();
        const manager = template.getModelManager();

        let complete = false;
        const pending: Promise<unknown>[] = [];

        const original =
            manager.updateExternalModels.bind(manager);

        const update = jest.spyOn(
            manager,
            'updateExternalModels'
        ).mockImplementation(() => {
            const operation = original().then(result => {
                complete = true;
                return result;
            });

            pending.push(operation);
            void operation.catch(() => undefined);

            return operation;
        });

        try {
            const result = template.validate({
                offline: false
            });

            expect(result).toBeDefined();

            await result;

            expect(complete).toBe(true);
        } finally {
            await Promise.allSettled(pending);
            update.mockRestore();
        }
    });

    it('propagates online model validation failures', async () => {
        const template = await createTemplate();
        const manager = template.getModelManager();

        manager.addCTOModel(
            `namespace qualification@1.0.0
             concept Record {
                 o MissingType value
             }`,
            'qualification.cto',
            true
        );

        const original =
            manager.updateExternalModels.bind(manager);

        const pending: Promise<unknown>[] = [];

        const update = jest.spyOn(
            manager,
            'updateExternalModels'
        ).mockImplementation(() => {
            const operation = original();

            pending.push(
                operation.catch(error => error)
            );

            return operation;
        });

        try {
            await expect(
                Promise.resolve().then(() =>
                    template.validate({ offline: false })
                )
            ).rejects.toThrow(/MissingType/);
        } finally {
            await Promise.all(pending);
            update.mockRestore();
        }
    });
});