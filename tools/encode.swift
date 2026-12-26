// encode <framesDir> <count> <fps> <audio.wav> <out.mp4> <bitrate>: JPEG frames + WAV -> H.264/AAC mp4
import AVFoundation
import CoreGraphics
import ImageIO
let a = CommandLine.arguments, dir = a[1], count = Int(a[2])!, fps = Int32(a[3])!, wav = URL(fileURLWithPath: a[4]), out = URL(fileURLWithPath: a[5]), rate = Int(a[6])!
try? FileManager.default.removeItem(at: out)
func frame(_ i: Int) -> CGImage { let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: String(format: "%@/%05d.jpg", dir, i)) as CFURL, nil)!; return CGImageSourceCreateImageAtIndex(s, 0, nil)! }
let first = frame(0), w = first.width, h = first.height
let writer = try! AVAssetWriter(outputURL: out, fileType: .mp4); writer.shouldOptimizeForNetworkUse = true
let v = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: w, AVVideoHeightKey: h,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: rate, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: 90, AVVideoExpectedSourceFrameRateKey: fps] as [String: Any]])
let ad = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: v, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: w, kCVPixelBufferHeightKey as String: h])
let au = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 48000, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 160000])
writer.add(v); writer.add(au)
let asset = AVURLAsset(url: wav), reader = try! AVAssetReader(asset: asset)
let track = asset.tracks(withMediaType: .audio)[0], ro = AVAssetReaderTrackOutput(track: track, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM]); reader.add(ro); reader.startReading()
writer.startWriting(); writer.startSession(atSourceTime: .zero)
let g = DispatchGroup(); g.enter(); g.enter()
var i = 0
v.requestMediaDataWhenReady(on: DispatchQueue(label: "v")) {
  while v.isReadyForMoreMediaData {
    if i >= count { v.markAsFinished(); g.leave(); return }
    autoreleasepool {
      var pb: CVPixelBuffer?; CVPixelBufferPoolCreatePixelBuffer(nil, ad.pixelBufferPool!, &pb); let b = pb!
      CVPixelBufferLockBaseAddress(b, [])
      let c = CGContext(data: CVPixelBufferGetBaseAddress(b), width: w, height: h, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(b), space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
      c.draw(frame(i), in: CGRect(x: 0, y: 0, width: w, height: h)); CVPixelBufferUnlockBaseAddress(b, [])
      ad.append(b, withPresentationTime: CMTime(value: Int64(i), timescale: fps)); i += 1
    }
  }
}
au.requestMediaDataWhenReady(on: DispatchQueue(label: "a")) {
  while au.isReadyForMoreMediaData { if let s = ro.copyNextSampleBuffer() { au.append(s) } else { au.markAsFinished(); g.leave(); return } }
}
g.wait(); let sem = DispatchSemaphore(value: 0); writer.finishWriting { sem.signal() }; sem.wait()
print(writer.status == .completed ? "ok \(w)x\(h) \(count) frames" : "failed \(String(describing: writer.error))")
