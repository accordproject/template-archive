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

// FROM https://github.com/micromata/generator-http-fake-backend/blob/master/generators/app/promptingHelpers.js

import chalk from 'chalk';

/**
 * Validates a template name.
 * @param {string} value the proposed template name
 * @return {(string|boolean)} an error message string, or true if valid
 */
export function validateTemplateName(value: string): string | boolean {
    const check = (/^[a-z_-]*$/).test(value);

    if (!check) {
        return chalk.red('The template name can only contain lowercase letters, _ & -');
    } else {
        return check;
    }
}

/**
 * Validates a model namespace. The version is optional.
 * @param {string} value the proposed namespace
 * @return {(string|boolean)} an error message string, or true if valid
 */
export function validateNamespace(value: string): string | boolean {
    const check = (/^[a-z_]\w*(\.[a-z_]\w*)*(@\d+\.\d+\.\d+)?$/i).test(value);

    if (!check) {
        return chalk.red('The namespace must look like org.example.mytemplate or org.example.mytemplate@1.0.0');
    } else {
        return check;
    }
}

/**
 * Adds version 1.0.0 to a namespace that has none, because Concerto only
 * accepts versioned namespaces.
 * @param {string} namespace the namespace
 * @return {string} the namespace with a version
 */
export function addNamespaceVersion(namespace: string): string {
    return namespace.includes('@') ? namespace : `${namespace}@1.0.0`;
}
