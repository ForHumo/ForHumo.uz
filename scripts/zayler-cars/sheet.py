import sys,json
from PIL import Image,ImageDraw
ids=json.load(open('ids.json'))
for n in range(0,88,15):
    g=ids[n:n+15]; S=Image.new('RGB',(1950,1900),'#ededf0'); d=ImageDraw.Draw(S)
    for k,i in enumerate(g):
        a=Image.open(f'out/{i}.png').convert('RGBA'); a.thumbnail((630,350)); x,y=k%3*650+10,k//3*380+22; S.paste(a,(x,y),a); d.text((x,y-16),i,fill='red')
    S.save(f's{n//15}.jpg',quality=88)
