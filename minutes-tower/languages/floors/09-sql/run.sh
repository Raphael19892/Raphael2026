#!/bin/sh
exec sqlite3 -batch :memory: < mosaic.sql
