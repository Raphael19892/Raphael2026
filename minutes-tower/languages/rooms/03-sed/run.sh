#!/bin/sh
yes 321000123333 | head -n 3 | sed -n -f paper.sed
