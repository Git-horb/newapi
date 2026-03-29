const { chat: quillbotChat, clearSession: quillbotClearSession } = require('../services/quillbotService');

const promptedSessions = new Set();

exports.chat = async (req, res) => {
    try {
        const { q, prompt, id } = req.query;
        if (!q) {
            return res.status(400).json({
                success: false,
                message: "Query parameter 'q' is required. Optional: 'id' (session ID for memory), 'prompt' (system prompt)"
            });
        }

        const sessionId = id || `anon_${Date.now()}`;

        let message = q;
        if (prompt && prompt.trim() && !promptedSessions.has(sessionId)) {
            message = `[Instructions: ${prompt.trim()}]\n\n${q}`;
            promptedSessions.add(sessionId);
        }

        const result = await quillbotChat(message, sessionId);

        return res.status(200).json({
            success: true,
            creator: "DavidXTech",
            data: {
                reply: result.reply,
                session: sessionId,
            }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

exports.clearSession = async (req, res) => {
    try {
        const { id } = req.query;
        if (!id) {
            return res.status(400).json({
                success: false,
                message: "Query parameter 'id' (session ID) is required"
            });
        }

        const deleted = quillbotClearSession(id);
        promptedSessions.delete(id);
        return res.status(200).json({
            success: true,
            message: deleted ? "Session cleared" : "Session not found"
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
