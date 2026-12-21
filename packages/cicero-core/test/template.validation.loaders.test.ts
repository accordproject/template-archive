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
import { ModelManager } from '@accordproject/concerto-core';

describe('Template loader validation completion (#978)', () => {
    const fixture = './test/data/helloworldstate';

    async function verifyResolutionCompletion(
        load: () => Promise<unknown>
    ) {
        const original =
            ModelManager.prototype.updateExternalModels;

        type Resolution = ReturnType<typeof original>;
        type ResolutionArgs = Parameters<typeof original>;

        let started = 0;
        let completed = 0;
        let loaderFinished = false;
        let draining = false;

        const pending: Resolution[] = [];
        const releases: Array<() => void> = [];

        const update = jest.spyOn(
            ModelManager.prototype,
            'updateExternalModels'
        ).mockImplementation(function (
            this: ModelManager,
            ...args: ResolutionArgs
        ): Resolution {
            started++;

            const operation = (async () => {
                try {
                    const result = await original.apply(
                        this,
                        args
                    );

                    if (!draining) {
                        await new Promise<void>(resolve => {
                            releases.push(resolve);
                        });
                    }

                    return result;
                } finally {
                    completed++;
                }
            })();

            pending.push(operation);

            // Observe rejection without changing the
            // promise returned to the production caller.
            void operation.catch(() => undefined);

            return operation;
        });

        const loading = Promise.resolve()
            .then(load)
            .finally(() => {
                loaderFinished = true;
            });

        const observed = loading.then(
            () => undefined,
            () => undefined
        );

        try {
            const deadline = Date.now() + 5000;

            while (!loaderFinished) {
                if (Date.now() >= deadline) {
                    throw new Error(
                        'Loader qualification exceeded deadline'
                    );
                }

                await new Promise<void>(resolve =>
                    setImmediate(resolve)
                );

                if (loaderFinished) {
                    break;
                }

                const release = releases.shift();

                if (release) {
                    release();
                }
            }

            await loading;

            expect(started).toBe(1);
            expect(completed).toBe(started);
        } finally {
            draining = true;

            for (const release of releases.splice(0)) {
                release();
            }

            let cleanupTimer:
                ReturnType<typeof setTimeout> | undefined;

            try {
                await Promise.race([
                    (async () => {
                        await observed;
                        await Promise.allSettled(pending);
                    })(),
                    new Promise<never>((_, reject) => {
                        cleanupTimer = setTimeout(() => {
                            reject(new Error(
                                'Loader cleanup exceeded deadline'
                            ));
                        }, 3000);
                    })
                ]);
            } finally {
                if (cleanupTimer !== undefined) {
                    clearTimeout(cleanupTimer);
                }

                update.mockRestore();
            }
        }
    }

    it('completes all resolution before returning a directory template',
        async () => {
            await verifyResolutionCompletion(() =>
                Template.fromDirectory(fixture, {
                    offline: false
                })
            );
        }, 10000);

    it('completes all resolution before returning an archive template',
        async () => {
            const source = await Template.fromDirectory(
                fixture,
                { offline: true }
            );

            const archive = await source.toArchive();

            await verifyResolutionCompletion(() =>
                Template.fromArchive(archive, {
                    offline: false
                })
            );
        }, 10000);
});