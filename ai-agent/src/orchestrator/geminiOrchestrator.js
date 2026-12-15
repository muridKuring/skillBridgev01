import { GoogleGenAI } from '@google/genai';
import { APPROVAL_LEVELS } from './activityLogger.js';

export const DEFAULT_ORCHESTRATOR_CONFIG = Object.freeze({
    primaryModel: 'gemini-3.5-flash',
    fallbackModel: 'gemini-3.5-flash-lite',
    maxRetries: 2,
    baseDelayMs: 1000,
    maxToolTurns: 8,
    temperature: 0.3,
});

function defaultSleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
* Menentukan apakah error dari Gemini API bersifat sementara (layak dicoba ulang)
* seperti rate limit (429), server overload (500/502/503/504), atau network timeout.
*/
export function isRetryableError(error) {
    if (!error) return false;

    const status = error.status ?? error.statusCode ?? error.code;
    if ([429, 500, 502, 503, 504].includes(Number(status))) {
        return true;
    }

    const message = String(error.message || '').toLowerCase();
    return (
        message.includes('429') ||
        message.includes('rate limit') ||
        message.includes('quota') ||
        message.includes('resource exhausted') ||
        message.includes('503') ||
        message.includes('unavailable') ||
        message.includes('overloaded') ||
        message.includes('timeout') ||
        message.includes('econnreset') ||
        message.includes('fetch failed')
    );
}

/**
* Membuat instance GoogleGenAI client dari @google/genai.
*/
export function createGeminiClient(apiKey) {
    if (!apiKey) {
        throw new Error('GEMINI_API_KEY wajib disediakan untuk membuat Gemini client');
    }
    return new GoogleGenAI({ apiKey });
}

/**
* Memanggil LLM dengan mekanisme retry terbatas + exponential backoff,
* lalu fallback otomatis ke gemini-3.5-flash-lite jika model utama tetap gagal.
*/
async function callModelWithRetryAndFallback({
    generateContentFn,
    contents,
    systemInstruction,
    functionDeclarations,
    temperature,
    primaryModel,
    fallbackModel,
    maxRetries,
    baseDelayMs,
    sleepFn,
    logger,
    turnNumber,
}) {
    const stepHandle = await logger.startStep({
        toolName: `llm_reasoning_turn_${turnNumber}`,
        approvalLevel: APPROVAL_LEVELS.AUTO_DRAFT,
        modelUsed: primaryModel,
        inputSummary: {
            turn: turnNumber,
            messageCount: contents.length,
            availableTools: functionDeclarations.map((d) => d.name),
        },
    });

    const modelsToTry =
        fallbackModel && fallbackModel !== primaryModel
            ? [primaryModel, fallbackModel]
            : [primaryModel];

    let totalRetryCount = 0;
    let lastError = null;

    for (let modelIdx = 0; modelIdx < modelsToTry.length; modelIdx += 1) {
        const currentModel = modelsToTry[modelIdx];
        const isUsingFallback = modelIdx > 0;

        if (isUsingFallback) {
            totalRetryCount += 1;
            await stepHandle.markRetry({
                retryCount: totalRetryCount,
                modelUsed: currentModel,
                errorDetail: `Beralih ke model cadangan (${currentModel}) setelah model utama gagal: ${lastError?.message || 'Unknown error'}`,
            });
        }

        for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
            try {
                const config = {
                    systemInstruction,
                    temperature,
                };

                if (functionDeclarations.length > 0) {
                    config.tools = [{ functionDeclarations }];
                }

                const response = await generateContentFn({
                    model: currentModel,
                    contents,
                    config,
                });

                const functionCalls = response?.functionCalls ?? [];
                const textOutput = typeof response?.text === 'string' ? response.text : '';

                await stepHandle.markSuccess({
                    modelUsed: currentModel,
                    outputSummary: {
                        modelUsed: currentModel,
                        functionCallCount: functionCalls.length,
                        requestedTools: functionCalls.map((fc) => fc.name),
                        textPreview: textOutput.slice(0, 150),
                    },
                });

                return {
                    response,
                    modelUsed: currentModel,
                    retryCount: totalRetryCount,
                };
            } catch (err) {
                lastError = err;
                const canRetrySameModel = attempt < maxRetries && isRetryableError(err);

                if (canRetrySameModel) {
                    totalRetryCount += 1;
                    await stepHandle.markRetry({
                        retryCount: totalRetryCount,
                        modelUsed: currentModel,
                        errorDetail: err.message || String(err),
                    });

                    const backoffMs = baseDelayMs * 2 ** attempt;
                    if (backoffMs > 0) {
                        await sleepFn(backoffMs);
                    }
                    continue;
                }

                // Hentikan loop model ini dan lanjut ke fallbackModel (jika tersedia)
                break;
            }
        }
    }

    const finalErrorMessage = `Seluruh model AI gagal merespons (${modelsToTry.join(' -> ')}): ${lastError?.message || 'Unknown error'}`;

    await stepHandle.markFailed({
        retryCount: totalRetryCount,
        modelUsed: modelsToTry[modelsToTry.length - 1],
        errorDetail: finalErrorMessage,
    });

    const fatalError = new Error(finalErrorMessage);
    fatalError.code = 'AI_MODEL_UNAVAILABLE';
    fatalError.cause = lastError;
    throw fatalError;
}

/**
* Menjalankan loop orkestrasi AI Agent secara end-to-end untuk satu tahap workflow.
*
* @param {object} params
* @param {string} params.systemInstruction - System prompt hasil buildSystemPrompt()
* @param {string} params.userPrompt - Instruksi awal pemicu workflow
* @param {Array<object>} [params.tools] - Daftar tool { declaration, handler, approvalLevel }
* @param {object} [params.toolContext] - Dependency injection context (userId, services, db, dll.)
* @param {object} params.logger - Instance dari createActivityLogger()
* @param {string} [params.apiKey] - Gemini API Key (wajib jika generateContentFn tidak disuntikkan)
* @param {Function} [params.generateContentFn] - Custom/mock generator untuk pengujian
* @param {Function} [params.sleepFn] - Custom/mock sleep untuk pengujian cepat
* @param {object} [params.config] - Override konfigurasi model/retry
*/
export async function runAgentOrchestrator({
    systemInstruction,
    userPrompt,
    tools = [],
    toolContext = {},
    logger,
    apiKey,
    generateContentFn,
    sleepFn = defaultSleep,
    config = {},
}) {
    if (!logger) {
        throw new Error('Activity logger wajib disertakan ke runAgentOrchestrator');
    }

    const mergedConfig = { ...DEFAULT_ORCHESTRATOR_CONFIG, ...config };

    let generator = generateContentFn;
    if (!generator) {
        const aiClient = createGeminiClient(apiKey);
        generator = (params) => aiClient.models.generateContent(params);
    }

    // Petakan tools berdasarkan nama untuk lookup O(1) saat function calling
    const toolsByName = new Map();
    const functionDeclarations = [];

    for (const tool of tools) {
        if (!tool?.declaration?.name || typeof tool.handler !== 'function') {
            throw new Error('Setiap tool wajib memiliki declaration.name dan fungsi handler');
        }
        toolsByName.set(tool.declaration.name, {
            declaration: tool.declaration,
            handler: tool.handler,
            approvalLevel: tool.approvalLevel ?? APPROVAL_LEVELS.AUTO_DRAFT,
        });
        functionDeclarations.push(tool.declaration);
    }

    const contents = [
        {
            role: 'user',
            parts: [{ text: userPrompt }],
        },
    ];

    const executedTools = [];
    let activeModel = mergedConfig.primaryModel;

    for (let turn = 1; turn <= mergedConfig.maxToolTurns; turn += 1) {
        const { response, modelUsed } = await callModelWithRetryAndFallback({
            generateContentFn: generator,
            contents,
            systemInstruction,
            functionDeclarations,
            temperature: mergedConfig.temperature,
            primaryModel: mergedConfig.primaryModel,
            fallbackModel: mergedConfig.fallbackModel,
            maxRetries: mergedConfig.maxRetries,
            baseDelayMs: mergedConfig.baseDelayMs,
            sleepFn,
            logger,
            turnNumber: turn,
        });

        activeModel = modelUsed;

        // Simpan turn balasan model ke riwayat percakapan
        const modelContent = response?.candidates?.[0]?.content;
        if (modelContent) {
            contents.push(modelContent);
        }

        const functionCalls = response?.functionCalls ?? [];

        // Jika model tidak lagi memanggil tool, loop selesai dan kembalikan jawaban akhir
        if (functionCalls.length === 0) {
            const finalText = typeof response?.text === 'string' ? response.text.trim() : '';
            return {
                finalText,
                modelUsed: activeModel,
                turnsUsed: turn,
                executedTools,
            };
        }

        // Eksekusi setiap tool yang diminta model secara berurutan
        const functionResponseParts = [];

        for (const call of functionCalls) {
            const toolEntry = toolsByName.get(call.name);
            const toolStep = await logger.startStep({
                toolName: call.name,
                approvalLevel: toolEntry?.approvalLevel ?? APPROVAL_LEVELS.AUTO_DRAFT,
                modelUsed: activeModel,
                inputSummary: call.args ?? {},
            });

            // Penjagaan 1: Tool tidak dikenal
            if (!toolEntry) {
                const errMsg = `Tool "${call.name}" tidak terdaftar di orchestrator`;
                await toolStep.markFailed({ errorDetail: errMsg, modelUsed: activeModel });
                executedTools.push({ name: call.name, success: false, error: errMsg });

                functionResponseParts.push({
                    functionResponse: {
                        ...(call.id ? { id: call.id } : {}),
                        name: call.name,
                        response: { success: false, error: errMsg },
                    },
                });
                continue;
            }

            // Penjagaan 2: Larang eksekusi otomatis untuk tool Tingkat 2 & 3 (HITL Guardrail)
            if (toolEntry.approvalLevel > APPROVAL_LEVELS.AUTO_DRAFT) {
                const errMsg = `Akses ditolak: Tool "${call.name}" memerlukan persetujuan manusia (Tingkat ${toolEntry.approvalLevel})`;
                await toolStep.markFailed({ errorDetail: errMsg, modelUsed: activeModel });
                executedTools.push({ name: call.name, success: false, error: errMsg });

                functionResponseParts.push({
                    functionResponse: {
                        ...(call.id ? { id: call.id } : {}),
                        name: call.name,
                        response: { success: false, error: errMsg },
                    },
                });
                continue;
            }

            // Eksekusi handler tool Tier 1
            try {
                const toolOutput = await toolEntry.handler(call.args ?? {}, {
                    ...toolContext,
                    logger,
                    modelUsed: activeModel,
                });

                await toolStep.markSuccess({
                    outputSummary: toolOutput,
                    modelUsed: activeModel,
                });

                executedTools.push({
                    name: call.name,
                    success: true,
                    output: toolOutput,
                });

                functionResponseParts.push({
                    functionResponse: {
                        ...(call.id ? { id: call.id } : {}),
                        name: call.name,
                        response: { success: true, data: toolOutput },
                    },
                });
            } catch (toolError) {
                const errMsg = toolError?.message || 'Terjadi kegagalan saat menjalankan tool';
                await toolStep.markFailed({
                    errorDetail: errMsg,
                    modelUsed: activeModel,
                });

                executedTools.push({
                    name: call.name,
                    success: false,
                    error: errMsg,
                });

                functionResponseParts.push({
                    functionResponse: {
                        ...(call.id ? { id: call.id } : {}),
                        name: call.name,
                        response: { success: false, error: errMsg },
                    },
                });
            }
        }

        // Kirim hasil eksekusi seluruh tool kembali ke Gemini untuk turn berikutnya
        contents.push({
            role: 'user',
            parts: functionResponseParts,
        });
    }

    const loopLimitError = new Error(
        `AI Agent melampaui batas maksimal ${mergedConfig.maxToolTurns} putaran eksekusi tool`
    );
    loopLimitError.code = 'AGENT_MAX_TURNS_EXCEEDED';
    throw loopLimitError;
}