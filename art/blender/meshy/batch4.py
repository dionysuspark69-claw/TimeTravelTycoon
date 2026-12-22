import batch as B, sys
from batch import OB
from concurrent.futures import ThreadPoolExecutor
B.J.clear(); B.J.update({
'tm1':("Vintage time machine capsule for passengers, round walk in cabin of dark carved oak wood and aged bronze, domed bronze roof with rivets and a small glowing teal lantern on top, open front doorway showing two red velvet seats inside, cream clock face above the door, four short curved bronze feet, worn hand crafted look, front view, no text",OB),
'tm2':("Steampunk time travel carriage, egg shaped cabin of teal painted riveted metal panels with aged brass trim and wooden door frame, big round glass windows glowing warm, large cream clock dial on the front, copper gears and pipes on the sides, small lantern on top, four sturdy brass feet, weathered hand crafted look, front view, no text",OB),
'tm3':("Whimsical time machine, tall birdcage shaped cabin with aged bronze ribs and dark walnut wood base and roof, burgundy leather bench seat inside, open sides, large cream clock dial on the base, one big tilted bronze ring with roman dial marks around the cabin, glowing teal crystal on top, worn hand crafted look, front view, no text",OB)})
if __name__=='__main__':
    with ThreadPoolExecutor(8) as ex: list(ex.map(B.run,sys.argv[1:] or B.J))
    print('ALL',B.call('/v1/balance'),flush=True)
