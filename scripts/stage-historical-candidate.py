"""Persist one private research candidate; never write public or production state keys."""
import hashlib,json,os,pathlib,re,sys,time,urllib.request,urllib.error,urllib.parse
KEY="como-statistics:history-candidate:11footy:2024-2025-SA:v1"
def main():
    path=pathlib.Path(sys.argv[1]);data=path.read_bytes()
    candidate=json.loads(data)
    if candidate.get("status")!="private_candidate_not_public" or candidate.get("season")!="2024/2025" or candidate.get("competition")!="Serie A" or candidate.get("covered")!=38 or candidate.get("expected")!=38 or len(candidate.get("matches",[]))!=38 or len(candidate.get("rosterCandidates",[]))<7 or candidate.get("source",{}).get("license")!="CC BY-NC 4.0":
        raise ValueError("unverified candidate")
    account=os.environ.get("CF_ACCOUNT_ID","");namespace=os.environ.get("CF_PLAYER_STATS_NAMESPACE_ID","");token=os.environ.get("CF_PLAYER_STATS_TOKEN","")
    if not re.fullmatch(r"[a-fA-F0-9]{32}",account) or not re.fullmatch(r"[a-fA-F0-9]{32}",namespace) or not token:raise ValueError("private staging credentials unavailable")
    url=f"https://api.cloudflare.com/client/v4/accounts/{account}/storage/kv/namespaces/{namespace}/values/{urllib.parse.quote(KEY,safe='')}"
    def request(method="GET",body=None):
        headers={"Authorization":"Bearer "+token}
        if body is not None:headers["Content-Type"]="application/octet-stream"
        try:
            with urllib.request.urlopen(urllib.request.Request(url,data=body,headers=headers,method=method),timeout=20) as res:return res.read()
        except urllib.error.HTTPError as e:
            if e.code==404 and method=="GET":return None
            raise RuntimeError(f"KV HTTP {e.code}") from None
    old=request()
    if old is not None and json.loads(old)!=candidate:raise ValueError("existing candidate differs; refusing overwrite")
    if old is None:
        if not json.loads(request("PUT",data)).get("success"):raise ValueError("KV write not confirmed")
    for i in range(13):
        actual=request()
        if actual is not None and json.loads(actual)!=candidate:raise ValueError("different candidate readback; refusing overwrite")
        if actual is not None and json.loads(actual)==candidate:
            print("PRIVATE_HISTORY_STAGED "+json.dumps({"covered":38,"players":len(candidate["players"]),"mapped":len(candidate["rosterCandidates"]),"sha256":hashlib.sha256(data).hexdigest(),"publicWrites":0}));return
        if i<12:time.sleep(8)
    raise ValueError("candidate readback not confirmed")
if __name__=="__main__":main()
