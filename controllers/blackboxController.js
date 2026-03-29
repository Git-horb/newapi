const { chat, clearSession } = require("../services/blackboxService");

exports.chat = async (req, res) => {
    try {
        const { q, id, prompt } = req.query;
        if (!q) {
            return res.status(400).json({
                success: false,
                message: "Query parameter 'q' is required. Optional: 'id' (session ID for memory), 'prompt' (system prompt)"
            });
        }

        const result = await chat(q, id || null, prompt || null);

        return res.status(200).json({
            success: true,
            creator: "DavidXTech",
            data: result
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
                message: "Query parameter 'id' is required"
            });
        }

        const cleared = clearSession(id);
        return res.status(200).json({
            success: true,
            message: cleared ? "Session cleared" : "Session not found"
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
