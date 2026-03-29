const { swapFace, swapVideoFace, generateBaby } = require("../services/pixnovaService");

exports.faceSwap = async (req, res) => {
    try {
        const { target, face } = req.query;
        if (!target || !face) {
            return res.status(400).json({
                success: false,
                message: "Both 'target' (image URL with the body) and 'face' (image URL with the face) are required"
            });
        }

        const resultUrl = await swapFace(target, face);

        return res.status(200).json({
            success: true,
            creator: "DavidXTech",
            data: { result: resultUrl }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

exports.videoFaceSwap = async (req, res) => {
    try {
        const { video, face } = req.query;
        if (!video || !face) {
            return res.status(400).json({
                success: false,
                message: "Both 'video' (video URL) and 'face' (image URL with the face) are required"
            });
        }

        const resultUrl = await swapVideoFace(video, face);

        return res.status(200).json({
            success: true,
            creator: "DavidXTech",
            data: { result: resultUrl }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

exports.babyGenerator = async (req, res) => {
    try {
        const { father, mother, gender } = req.query;
        if (!father || !mother) {
            return res.status(400).json({
                success: false,
                message: "Both 'father' (image URL) and 'mother' (image URL) are required. Optional: 'gender' (boy/girl)"
            });
        }

        const g = (gender || "boy").toLowerCase();
        if (!["boy", "girl"].includes(g)) {
            return res.status(400).json({
                success: false,
                message: "Gender must be 'boy' or 'girl'"
            });
        }

        const resultUrl = await generateBaby(father, mother, g);

        return res.status(200).json({
            success: true,
            creator: "DavidXTech",
            data: { result: resultUrl }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
