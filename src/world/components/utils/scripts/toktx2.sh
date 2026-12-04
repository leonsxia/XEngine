#!/bin/bash

read -p "Input gltf folder: " inputFolder
read -p "Input gltf file: " input
read -p "Output gltf folder: " outputFolder
read -p "Output gltf file: " output
read -p "Compress type[uastc/uastchq/etc1s]: " type
read -p "flipY: " flip

if [ "$flip" == "true" ]; then
    flipY="--lower_left_maps_to_s0t0"
else
    flipY=""
fi

mipmap=--genmipmap
uastc="--t2 --encode uastc --uastc_quality 4 --uastc_rdo_l .5 --uastc_rdo_d 65536 --zcmp 22"
uastchq="--t2 --encode uastc --uastc_quality 4 --uastc_rdo_l .25 --uastc_rdo_d 65536 --zcmp 22"
etc1s="--t2 --encode etc1s --clevel 4 --qlevel 255"
if [ "$type" == "uastc" ]; then
    echo "compress to uastc start"
    toktx $mipmap $uastc --assign_oetf linear --assign_primaries none $flipY "$outputFolder"/"$output" ./"$inputFolder"/"$input"
    echo "compress to uastc done"
elif [ "$type" == "uastchq" ]; then
    echo "compress to uastchq start"
    toktx $mipmap $uastchq --assign_oetf linear --assign_primaries none $flipY "$outputFolder"/"$output" ./"$inputFolder"/"$input"
    echo "compress to uastchq done"
elif [ "$type" == "etc1s" ]; then
    echo "compress to etc1s start"
    toktx $mipmap $etc1s --assign_oetf linear --assign_primaries none $flipY "$outputFolder"/"$output" ./"$inputFolder"/"$input"
    echo "compress to etc1s done"
fi

read -p "Press Enter to continue..."
exit

chmod +x toktx2.sh