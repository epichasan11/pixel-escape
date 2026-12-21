import Foundation
import WebKit

/// Serves the bundled `www` folder through `app://localhost/…` so the web build can use
/// normal absolute paths (`/data/…`, `/assets/…`) and fetch() works exactly like on a web server.
final class LocalSchemeHandler: NSObject, WKURLSchemeHandler {
    private let root: URL

    init(root: URL) {
        self.root = root.standardizedFileURL
        super.init()
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            finish(urlSchemeTask, url: nil, status: 400, mime: "text/plain; charset=utf-8", data: Data("Bad request".utf8))
            return
        }

        var relative = url.path
        if relative.isEmpty || relative == "/" { relative = "/index.html" }
        if let decoded = relative.removingPercentEncoding { relative = decoded }
        while relative.hasPrefix("/") { relative.removeFirst() }

        let indexURL = root.appendingPathComponent("index.html").standardizedFileURL
        let candidate = root.appendingPathComponent(relative).standardizedFileURL
        var fileURL: URL?
        var isDirectory: ObjCBool = false

        let insideRoot = candidate.path == root.path || candidate.path.hasPrefix(root.path + "/")
        if insideRoot,
           FileManager.default.fileExists(atPath: candidate.path, isDirectory: &isDirectory),
           !isDirectory.boolValue {
            fileURL = candidate
        } else if (candidate.pathExtension as NSString).length == 0 {
            // Single-page-app fallback for extensionless routes.
            fileURL = indexURL
        }

        guard let file = fileURL, let data = try? Data(contentsOf: file) else {
            finish(urlSchemeTask, url: url, status: 404, mime: "text/plain; charset=utf-8", data: Data("Not found".utf8))
            return
        }

        let mime = Self.mimeType(for: file.pathExtension.lowercased())
        finish(urlSchemeTask, url: url, status: 200, mime: mime, data: data)
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        // Requests are answered synchronously; nothing to cancel.
    }

    private func finish(_ task: WKURLSchemeTask, url: URL?, status: Int, mime: String, data: Data) {
        let responseURL = url ?? URL(string: "app://localhost/index.html")!
        let headers: [String: String] = [
            "Content-Type": mime,
            "Content-Length": String(data.count),
            "Cache-Control": "no-cache",
            "Access-Control-Allow-Origin": "*",
        ]
        guard let response = HTTPURLResponse(url: responseURL, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers) else {
            return
        }
        task.didReceive(response)
        if !data.isEmpty { task.didReceive(data) }
        task.didFinish()
    }

    private static func mimeType(for ext: String) -> String {
        switch ext {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json", "map": return "application/json; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "gif": return "image/gif"
        case "ico": return "image/x-icon"
        case "txt": return "text/plain; charset=utf-8"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        case "ttf": return "font/ttf"
        case "mp3": return "audio/mpeg"
        case "wav": return "audio/wav"
        case "ogg": return "audio/ogg"
        default: return "application/octet-stream"
        }
    }
}
