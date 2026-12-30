import hashlib,json,unittest
import prepare_winget as p

class TestWinGetDraft(unittest.TestCase):
    def setUp(self):
        self.version="2.3.2"
        self.blob=b"MZ example fixture - not an installer"
        self.digest=hashlib.sha256(self.blob).hexdigest()
        self.base=f"{p.REPO}/releases/download/v{self.version}"
        self.release={
          "tag_name":f"v{self.version}","draft":False,"prerelease":False,
          "html_url":f"{p.REPO}/releases/tag/v{self.version}",
          "assets":[{"name":p.ASSET,"id":1,"browser_download_url":self.base+"/"+p.ASSET,
                     "digest":"sha256:"+self.digest,"size":len(self.blob)},
                    {"name":"SHA256SUMS.txt","browser_download_url":self.base+"/SHA256SUMS.txt"}]
        }
    def fake(self,url):
        if url.startswith(p.API):return json.dumps(self.release).encode()
        if url.endswith(p.ASSET):return self.blob
        if url.endswith("SHA256SUMS.txt"):return (self.digest+"  "+p.ASSET).encode()
        raise AssertionError(url)
    def test_verified_release(self):
        evidence=p.check_release(self.version,self.fake)
        manifests=p.build_manifests(evidence)
        self.assertEqual(len(manifests),3)
        self.assertEqual(manifests["installer"][1]["Installers"][0]["InstallerSha256"],self.digest.upper())
        self.assertEqual(manifests["defaultLocale"][1]["PrivacyUrl"],p.PRIVACY)
        self.assertTrue(all(m[1]["ManifestVersion"]=="1.28.0" for m in manifests.values()))
    def test_rejects_bad_digest(self):
        self.release["assets"][0]["digest"]="sha256:"+"0"*64
        with self.assertRaises(ValueError): p.check_release(self.version,self.fake)
    def test_rejects_prerelease(self):
        self.release["prerelease"]=True
        with self.assertRaises(ValueError): p.check_release(self.version,self.fake)
    def test_rejects_unversioned(self):
        with self.assertRaises(ValueError): p.check_release("latest",self.fake)
    def test_rejects_wrong_url(self):
        self.release["assets"][0]["browser_download_url"]="https://example.com/installer.exe"
        with self.assertRaises(ValueError):p.check_release(self.version,self.fake)
    def test_historical_describes_existing_behavior(self):
        evidence=p.check_release(self.version,self.fake)
        m=p.build_manifests(evidence,historical=True)
        self.assertIn("can retrieve and cache a remote registry",m["defaultLocale"][1]["Description"])
if __name__=="__main__":unittest.main()
