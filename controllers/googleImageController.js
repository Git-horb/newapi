const { googleImage } = require("../services/googleImageService");

exports.search = async (req, res) => {
    try {
        const { q, safe } = req.query;
        if (!q) {
            return res.status(400).json({
                success: false,
                message: "Query parameter 'q' is required"
            });
        }

        const result = await googleImage(q, { safeSearch: safe || "off" });

        return res.status(200).json({
            success: true,
            ...result
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
