"""Renaissance, Industrial and Wild West models. People and props from earlier eras are reused in the scenes."""
import batch as B, sys
from batch import ST,OB
from concurrent.futures import ThreadPoolExecutor
S1=ST+", arms slightly away from body, empty hands"
B.J.clear(); B.J.update({
'ren0':("Renaissance painter and inventor, older man, olive plain skin, long neat grey hair and beard, wine red velvet beret, wine red knee length tunic with paint smudges, brown leather belt with brushes, dark tights, leather shoes",S1),
'ren1':("Renaissance noble woman, light plain skin, golden blonde braided updo with pearls, royal blue and gold brocade gown with puffed sleeves, ankle length, clearly feminine bare face",S1),
'ind0':("Victorian gentleman factory owner, ruddy light plain skin, big black curled moustache, tall black top hat, dark green tailcoat, gold waistcoat with pocket watch chain, grey striped trousers, polished black shoes",S1),
'ind1':("Victorian train engineer woman, dark brown plain skin, curly black hair in a bun, brass goggles on forehead, navy blue overalls over a white shirt with rolled sleeves, red neckerchief, brown boots",S1),
'ind2':("Victorian newspaper boy, tan plain skin, freckles, brown flat cap, mustard waistcoat over white shirt, brown knee length breeches, long grey socks, black shoes, brown canvas shoulder bag, cheeky grin",S1),
'west0':("Wild West sheriff man, brown plain skin, thick black moustache, cream cowboy hat, long tan duster coat, golden star badge, red bandana, blue jeans, brown cowboy boots",S1),
'west1':("Wild West cowgirl woman, light plain skin, long auburn braid, brown cowboy hat, turquoise shirt with white fringe, brown leather waistcoat, blue jeans, red cowboy boots, big smile",S1),
'west2':("Wild West gold prospector, elderly man, sun tanned plain skin, bushy white beard, floppy worn brown hat, faded red long sleeve shirt, blue trousers with suspenders, muddy brown boots, joyful grin",S1),
'duomo':("Renaissance Florence style cathedral, huge red tiled octagonal dome with white ribs and golden lantern, facade in white green and pink marble, tall square bell tower beside it, front view",OB),
'flyer':("Renaissance wooden flying machine with large bat shaped cream canvas wings spread wide, wooden frame, ropes and pulleys, seat in the middle, no person",OB),
'palazzo':("Italian Renaissance townhouse three floors, warm ochre plaster, arched windows with green shutters, stone arcade on the ground floor, terracotta roof, flower balcony, no text",OB),
'factory':("Victorian red brick factory, saw tooth glass roof, two tall round brick chimneys, big arched windows glowing warm, large iron gears and pipes on the wall, front view, no text",OB),
'loco':("Vintage steam locomotive with coal tender, black boiler with polished brass bands, red wheels and cowcatcher, tall chimney, big front lamp, side view, no text",OB),
'clock':("Victorian brick and stone clock tower, four large glowing cream clock faces, green copper pointed roof, ornate details, no text",OB),
'saloon':("Wild West saloon building, two floors, weathered teal and cream painted wood, balcony with railing, swinging doors, tall false front, blank sign board, no text",OB),
'stage':("Wild West stagecoach in red with yellow wheels, luggage on the roof, pulled by two brown horses, side view, no people, no text",OB),
'whorse':("Friendly brown and white pinto horse standing, brown leather western saddle and bridle, no rider",OB)})
if __name__=='__main__':
    with ThreadPoolExecutor(8) as ex: list(ex.map(B.run,sys.argv[1:] or B.J))
    print('ALL',B.call('/v1/balance'),flush=True)
