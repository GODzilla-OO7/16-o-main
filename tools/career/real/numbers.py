import zipfile,json,sys,collections,re
D=sys.argv[1]+'/'
def run(z,since,test):
    P={}
    zf=zipfile.ZipFile(D+z)
    for n in zf.namelist():
        if not n.endswith('.json'):continue
        m=json.loads(zf.read(n));i=m['info'];d=i['dates'][0]
        reg=i['registry']['people']
        for t,l in i['players'].items():
            for x in l:
                p=P.setdefault(reg[x],dict(n=x,t=t,first=d,last=d,m=0,r=0,b=0,o=0,wb=0,wr=0,w=0,st=0,c=0,pos=collections.Counter(),rt=collections.Counter()))
                p['first']=min(p['first'],d)
                if d>=p['last']:p['last']=d;p['t']=t;p['n']=x
                if d>=since:p['m']+=1
        if d<since:continue
        for inn in m['innings']:
            if inn.get('super_over'):continue
            seen=[]
            for ov in inn.get('overs',[]):
                for b in ov['deliveries']:
                    for x in (b['batter'],b['non_striker']):
                        if x not in seen:seen.append(x);P[reg[x]]['pos'][len(seen)]+=1
                    e=b.get('extras',{});p=P[reg[b['batter']]];p['r']+=b['runs']['batter'];p['b']+='wides' not in e
                    q=P[reg[b['bowler']]];q['wb']+=not('wides' in e or 'noballs' in e);q['wr']+=b['runs']['batter']+e.get('wides',0)+e.get('noballs',0)
                    for w in b.get('wickets',[]):
                        if w['player_out'] in reg and w['kind'] not in('retired hurt',):P[reg[w['player_out']]]['o']+=1
                        if w['kind'] in('bowled','caught','lbw','stumped','caught and bowled','hit wicket'):q['w']+=1
                        for f in w.get('fielders',[]):
                            if f.get('name') in reg and reg[f['name']] in P:
                                k=P[reg[f['name']]];k['st' if w['kind']=='stumped' else 'c']+=1
    return P
T=run('tests_male_json.zip','2022-06-01',1);B=run('bbl_male_json.zip','2022-06-01',0)
for X in(T,B):
    for p in X.values():p['pos']=round(sum(k*v for k,v in p['pos'].items())/max(1,sum(p['pos'].values())),1);del p['rt']
json.dump([T,B],open(sys.argv[2],'w'))
