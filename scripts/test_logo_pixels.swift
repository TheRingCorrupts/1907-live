
// Synthetic pixels: blue emblem stays blue; dark lettering becomes white;
// premultiplied edges stay premultiplied; clear pixels remain clear.
func same(_ a:(UInt8,UInt8,UInt8),_ b:(UInt8,UInt8,UInt8))->Bool {
    a.0==b.0 && a.1==b.1 && a.2==b.2
}
precondition(same(LeagueLogoCleanup.darkPixel(15,77,164,255,wordmark:false),(15,77,164)))
precondition(same(LeagueLogoCleanup.darkPixel(0,20,80,255,wordmark:false),(0,20,80)))
precondition(same(LeagueLogoCleanup.darkPixel(0,20,80,255,wordmark:true),(255,255,255)))
precondition(same(LeagueLogoCleanup.darkPixel(0,0,0,128,wordmark:false),(128,128,128)))
precondition(same(LeagueLogoCleanup.darkPixel(0,0,0,0,wordmark:true),(0,0,0)))
precondition(same(LeagueLogoCleanup.darkPixel(0,140,230,255,wordmark:true),(0,140,230)))
print("Serie A logo pixel checks passed")
