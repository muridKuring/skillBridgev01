import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
    APPROVAL_LEVELS,
    STEP_STATUS,
    createActivityLogger,
    runAgentOrchestrator,
} from '@skillbridge/ai-agent';

describe('Gemini Orchestrator, Retry & Fallback (Tahap 3.3)', () => {
    it('menjalankan multi-turn function calling dan mencatat seluruh langkah ke activity logger', async () => {
        const logger = createActivityLogger({ userId: 'user-123' });
        let callTurn = 0;

        // Simulasi 2 putaran: Turn 1 model memanggil tool, Turn 2 model memberi jawaban akhir
        const mockGenerateContent = async ({ contents }) => {
            callTurn += 1;
            if (callTurn === 1) {
                return {
                    functionCalls: [
                        {
                            id: 'call-1',
                            name: 'get_user_skills',
                            args: { includeProjects: true },
                        },
                    ],
                    candidates: [
                        {
                            content: {
                                role: 'model',
                                parts: [
                                    {
                                        functionCall: {
                                            id: 'call-1',
                                            name: 'get_user_skills',
                                            args: { includeProjects: true },
                                        },
                                    },
                                ],
                            },
                        },
                    ],
                };
            }

            // Pastikan functionResponse dari turn 1 terkirim ke contents turn 2
            const lastMessage = contents[contents.length - 1];
            assert.equal(lastMessage.role, 'user');
            assert.equal(lastMessage.parts[0].functionResponse.name, 'get_user_skills');
            assert.deepEqual(lastMessage.parts[0].functionResponse.response.data, {
                skills: ['Tailwind CSS', 'Figma'],
            });

            return {
                text: 'Analisis selesai berdasarkan 2 skill utama pengguna.',
                functionCalls: [],
                candidates: [
                    {
                        content: {
                            role: 'model',
                            parts: [{ text: 'Analisis selesai berdasarkan 2 skill utama pengguna.' }],
                        },
                    },
                ],
            };
        };

        const getUserSkillsTool = {
            approvalLevel: APPROVAL_LEVELS.AUTO_DRAFT,
            declaration: {
                name: 'get_user_skills',
                description: 'Ambil daftar skill pengguna',
            },
            handler: async (args) => {
                assert.equal(args.includeProjects, true);
                return { skills: ['Tailwind CSS', 'Figma'] };
            },
        };

        const result = await runAgentOrchestrator({
            systemInstruction: 'System prompt test',
            userPrompt: 'Analisis skill saya',
            tools: [getUserSkillsTool],
            logger,
            generateContentFn: mockGenerateContent,
            sleepFn: async () => {},
        });

        assert.equal(result.finalText, 'Analisis selesai berdasarkan 2 skill utama pengguna.');
        assert.equal(result.modelUsed, 'gemini-3.5-flash');
        assert.equal(result.turnsUsed, 2);
        assert.equal(result.executedTools.length, 1);
        assert.equal(result.executedTools[0].success, true);

        const logs = logger.getEntries();
        assert.equal(logs.length, 3); // turn 1 LLM -> tool get_user_skills -> turn 2 LLM
        assert.equal(logs[0].tool_name, 'llm_reasoning_turn_1');
        assert.equal(logs[1].tool_name, 'get_user_skills');
        assert.equal(logs[2].tool_name, 'llm_reasoning_turn_2');
        assert.ok(logs.every((l) => l.status === STEP_STATUS.SUCCESS));
    });

    it('melakukan retry dan fallback otomatis ke gemini-3.5-flash-lite saat model utama rate-limited', async () => {
        const logger = createActivityLogger({ userId: 'user-123' });
        const calledModels = [];

        const mockGenerateContent = async ({ model }) => {
            calledModels.push(model);

            // Model utama selalu gagal dengan 429 Rate Limit
            if (model === 'gemini-3.5-flash') {
                const err = new Error('429 Resource exhausted: rate limit exceeded');
                err.status = 429;
                throw err;
            }

            // Model cadangan berhasil
            return {
                text: 'Berhasil dijawab oleh model cadangan.',
                functionCalls: [],
                candidates: [
                    {
                        content: {
                            role: 'model',
                            parts: [{ text: 'Berhasil dijawab oleh model cadangan.' }],
                        },
                    },
                ],
            };
        };

        const result = await runAgentOrchestrator({
            systemInstruction: 'System prompt test',
            userPrompt: 'Halo agen',
            tools: [],
            logger,
            generateContentFn: mockGenerateContent,
            sleepFn: async () => {},
            config: { maxRetries: 2, baseDelayMs: 10 },
        });

        assert.equal(result.modelUsed, 'gemini-3.5-flash-lite');
        assert.equal(result.finalText, 'Berhasil dijawab oleh model cadangan.');

        // 1 percobaan awal + 2 retry di primary, lalu 1 percobaan sukses di fallback
        assert.deepEqual(calledModels, [
            'gemini-3.5-flash',
            'gemini-3.5-flash',
            'gemini-3.5-flash',
            'gemini-3.5-flash-lite',
        ]);

        const logEntry = logger.getEntries()[0];
        assert.equal(logEntry.status, STEP_STATUS.SUCCESS);
        assert.equal(logEntry.model_used, 'gemini-3.5-flash-lite');
        assert.equal(logEntry.retry_count, 3);
    });

    it('mencatat status failed jika model utama dan model cadangan sama-sama gagal', async () => {
        const logger = createActivityLogger({ userId: 'user-123' });

        const mockGenerateContent = async () => {
            const err = new Error('503 Service Unavailable');
            err.status = 503;
            throw err;
        };

        await assert.rejects(
            () =>
                runAgentOrchestrator({
                    systemInstruction: 'System prompt test',
                    userPrompt: 'Halo agen',
                    tools: [],
                    logger,
                    generateContentFn: mockGenerateContent,
                    sleepFn: async () => {},
                    config: { maxRetries: 1, baseDelayMs: 5 },
                }),
            /Seluruh model AI gagal merespons/
        );

        const logEntry = logger.getEntries()[0];
        assert.equal(logEntry.status, STEP_STATUS.FAILED);
        assert.ok(logEntry.error_detail.includes('503 Service Unavailable'));
    });

    it('memblokir eksekusi otomatis jika model mencoba memanggil tool Tingkat 2 atau 3', async () => {
        const logger = createActivityLogger({ userId: 'user-123' });
        let turn = 0;
        let dangerousHandlerCalled = false;

        const mockGenerateContent = async ({ contents }) => {
            turn += 1;
            if (turn === 1) {
                return {
                    functionCalls: [{ id: 'c1', name: 'send_pitch_email', args: {} }],
                    candidates: [
                        {
                            content: {
                                role: 'model',
                                parts: [{ functionCall: { id: 'c1', name: 'send_pitch_email', args: {} } }],
                            },
                        },
                    ],
                };
            }

            const toolResp = contents[contents.length - 1].parts[0].functionResponse.response;
            assert.equal(toolResp.success, false);
            assert.ok(toolResp.error.includes('memerlukan persetujuan manusia'));

            return {
                text: 'Saya tidak dapat mengirim email tanpa persetujuan Anda di Approval Center.',
                functionCalls: [],
            };
        };

        const restrictedTool = {
            approvalLevel: APPROVAL_LEVELS.PUBLISH_SEND, // Tingkat 3
            declaration: { name: 'send_pitch_email', description: 'Kirim email' },
            handler: async () => {
                dangerousHandlerCalled = true;
                return { sent: true };
            },
        };

        const result = await runAgentOrchestrator({
            systemInstruction: 'System prompt test',
            userPrompt: 'Kirim email sekarang',
            tools: [restrictedTool],
            logger,
            generateContentFn: mockGenerateContent,
            sleepFn: async () => {},
        });

        assert.equal(dangerousHandlerCalled, false);
        assert.equal(result.executedTools[0].success, false);
        assert.equal(logger.getEntries()[1].status, STEP_STATUS.FAILED);
    });
});