from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page()
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.evaluate('window.capture=true')
 p.set_content(Path('Bramble.html').read_text())
 p.evaluate('window.ready')
 result=p.evaluate('''()=>{
  const landings=new Set()
  for(let i=0;i<1800;i++){
   const [x,y,on]=advance(1)
   if(on)landings.add(y)
  }
  return [state(),[...landings]]
 }''')
 print(result)
 assert result[0][0]>2950 and set(result[1]) >= {0,81,160,89,155,80,144}
 p.evaluate('document.querySelector("#flat").click();document.querySelector("#stops button").click()')
 for i in range(4):
  p.select_option('#outfit',index=i)
  p.evaluate('window.frame()')
 p.keyboard.down('ArrowRight')
 p.keyboard.press('Space')
 assert p.evaluate('window.advance(8)[0]>510 && window.state()[1]>0 && window.state()[3]')
 p.evaluate('let el=document.querySelector("#road");el.value=2550;el.dispatchEvent(new Event("input"))')
 p.keyboard.press('Space')
 x,y,stand,flat=p.evaluate('advance(80)')
 print('Optional ledge',x,y,stand)
 assert stand and y==78
 p.keyboard.up('ArrowRight')
 p.keyboard.down('ArrowDown')
 p.keyboard.press('Space')
 assert p.evaluate('advance(60)[1]')==0
 for i in range(1,13):
  p.select_option("#inspect",index=i)
  p.select_option("#level",index=1+i%3)
  p.select_option("#view",index=i%3)
  p.evaluate("window.frame()")
 print("12 inspector models OK")
 assert not errors,errors
 print('All seven platform heights, traversal, drop, flat camera and outfits passed')
