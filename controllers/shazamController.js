const { recognizeSong, searchSong } = require("../services/shazamService");

exports.recognize = async (req, res) => {
    try {
        const { url } = req.query;
        if (!url) {
            return res.status(400).json({
                success: false,
                message: "Query parameter 'url' is required (direct URL to audio/video - supports mp3, mp4, m4a, ogg, opus, wav, webm, flac, aac)"
            });
        }

        const result = await recognizeSong(url);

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

exports.search = async (req, res) => {
    try {
        const { q } = req.query;
        if (!q) {
            return res.status(400).json({
                success: false,
                message: "Query parameter 'q' is required (song name, artist, or lyrics)"
            });
        }

        const result = await searchSong(q);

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
