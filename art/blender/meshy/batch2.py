import batch as B, sys
from batch import ST,OB
from concurrent.futures import ThreadPoolExecutor
S1=ST+", arms slightly away from body"
B.J.clear(); B.J.update({
'rome0':("Ancient Roman senator man, olive plain skin, short grey hair with golden laurel wreath, white toga with deep red border, leather sandals, kind smile",S1),
'rome1':("Ancient Roman legionary soldier woman, tan plain skin, polished steel segmented armor, red tunic, red crested helmet, brown leather belt and boots, empty hands",S1),
'rome2':("Ancient Roman noble woman, fair plain skin, elegant curly auburn updo with gold band, sky blue stola dress to the ankles with gold trim, sandals",S1),
'rome3':("Ancient Roman baker man, deep brown plain skin, curly black hair and short beard, cream tunic with mustard apron, holding a round loaf of bread, sandals",S1),
'med0':("Medieval knight man, fair plain skin, short brown hair and moustache, shining steel plate armor with royal blue tabard and gold lion emblem, no helmet, empty hands",S1),
'med1':("Medieval princess, light brown plain skin, long wavy black hair with small golden crown, emerald green gown with gold trim, ankle length",S1),
'med2':("Medieval court jester man, pale plain skin, big grin, red and yellow diamond pattern costume with bell hat and pointed shoes",S1),
'med3':("Medieval blacksmith woman, dark brown plain skin, short braided hair with orange headscarf, brown leather apron over rust shirt, thick gloves, sturdy boots",S1),
'vik0':("Viking warrior man, big sturdy build, fair plain skin, long blonde braided beard, brown fur shoulder cloak, dark blue tunic, leather belt, fur boots, empty hands",S1),
'vik1':("Viking shieldmaiden woman, fair plain skin, long red braids, leather armor with silver studs over teal tunic, fur collar, tall leather boots, empty hands",S1),
'vik2':("Viking boy teenager, light plain skin, messy blond hair, oversized iron helmet, mustard wool tunic, grey trousers, fur boots, excited grin",S1),
'vik3':("Viking seer elder woman, light plain skin, long white hair, deep purple hooded wool cloak with silver brooch, rune necklace, grey dress to the ankles",S1),
'colosseum':("Roman Colosseum newly built and complete, tall oval arena facade with three rows of arches, statues in arches, red awning banners on top, warm travertine stone",OB),
'rtemple':("Ancient Roman temple, white marble columns, triangular pediment with gold relief, terracotta roof, wide front steps, red banners between the columns, front view",OB),
'chariot':("Roman racing chariot in red and gold pulled by one white horse with red harness, side view",OB),
'fountain':("Roman marble fountain with statue of a sea god, round basin with clear turquoise water",OB),
'rstall':("Ancient Roman market stall, wooden counter with terracotta red and cream striped awning, clay amphorae, grapes, bread and fruit baskets, no text",OB),
'castle':("Grand medieval castle, light grey stone, tall round towers with blue cone roofs, gatehouse with drawbridge, colorful flags, front view",OB),
'house':("Medieval timber framed house, cream plaster and dark wooden beams, steep orange tiled roof, flower boxes, small lanterns, no text",OB),
'windmill':("Medieval windmill, round stone base, wooden cap, four large cream cloth sails, front view",OB),
'horse':("Medieval armored horse standing, blue and gold cloth caparison, steel head armor, friendly face, no rider",OB),
'mstall':("Medieval market stall, wooden cart with green and cream striped canopy, wheels of cheese, apples, pumpkins and barrels, no text",OB),
'longship':("Viking longship with carved dragon head prow, large red and white striped square sail, round colorful shields along the side, side view",OB),
'longhouse':("Viking great hall longhouse, dark carved wood, curved steep thatched roof with crossed dragon head gables, glowing doorway, front view",OB),
'runestone':("Tall Viking runestone, weathered grey rock with carved knotwork glowing soft teal, moss at the bottom",OB),
'moose':("Friendly moose standing, big antlers, brown fur, small red blanket on its back",OB),
'vstall':("Viking market stall, rough wooden table with fur covered roof, hanging fish, round shields, axes, barrels and bread, no text",OB)})
B.run_all=lambda n:B.run(n)
with ThreadPoolExecutor(8) as ex: list(ex.map(B.run,sys.argv[1:] or B.J))
print('ALL',B.call('/v1/balance'),flush=True)
