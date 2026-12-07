import AppKit
let size = NSSize(width: 1024, height: 1024)
let image = NSImage(size: size)
image.lockFocus()
NSColor(red: 11/255, green: 61/255, blue: 145/255, alpha: 1).setFill()
NSBezierPath(rect: NSRect(origin: .zero, size: size)).fill()
NSColor(red: 10/255, green: 37/255, blue: 64/255, alpha: 1).setFill()
NSBezierPath(rect: NSRect(x: 0, y: 0, width: 1024, height: 270)).fill()
func draw(_ value: String, size: CGFloat, y: CGFloat, color: NSColor) {
    let attributes: [NSAttributedString.Key: Any] = [.font: NSFont.systemFont(ofSize: size, weight: .heavy), .foregroundColor: color]
    let text = NSAttributedString(string: value, attributes: attributes)
    text.draw(at: NSPoint(x: (1024 - text.size().width)/2, y: y))
}
draw("1907", size: 282, y: 410, color: .white)
draw("PLUS", size: 107, y: 136, color: .white)
image.unlockFocus()
guard let tiff = image.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff), let png = rep.representation(using: .png, properties: [:]) else { fatalError("Icon generation failed") }
try png.write(to: URL(fileURLWithPath: "iOS/Live1907/Assets.xcassets/AppIcon.appiconset/AppIcon.png"))
