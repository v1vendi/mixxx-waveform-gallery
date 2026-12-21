// Prints "<owner pid> <layer> <window id>" for each on-screen window.
import CoreGraphics
let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as? [[String: Any]] ?? []
for w in list {
    print(w[kCGWindowOwnerPID as String] ?? -1, w[kCGWindowLayer as String] ?? -1, w[kCGWindowNumber as String] ?? 0)
}
