import { IMyContract, IMyRequest, IMyResponse } from "./generated/<%= data.modelNamespace %>";

type MyContractResponse = {
    result: IMyResponse;
}

// @ts-ignore TemplateLogic is provided by the template engine
class MyContractLogic extends TemplateLogic<IMyContract> {
    async trigger(data: IMyContract, request: IMyRequest): Promise<MyContractResponse> {
        return {
            result: {
                output: `Hello ${data.name} ${request.input}`,
                $timestamp: new Date().toISOString(),
                $class: '<%= data.modelNamespace %>.MyResponse'
            }
        };
    }
}

export default MyContractLogic;
