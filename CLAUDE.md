# Long-form

## Downloading videos

Always download videos slowly. Don't rush: repeated quick tries make YouTube show its "confirm you're not a bot" check.

1. Install yt-dlp, ffmpeg and Deno first, so that one attempt is enough.
2. Make a single attempt with pauses between requests:

   ```sh
   yt-dlp --sleep-requests 5 --sleep-interval 10 --max-sleep-interval 20 --retries 1 --extractor-retries 0 <other options> <url>
   ```

3. In a Claude Code cloud session, add `--proxy "$HTTPS_PROXY"`. Without it, ffmpeg cannot download a section of a video.
