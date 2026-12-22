<?xml version="1.0"?>
<!-- XSLT turns one tree into another. Here two trees written in XML, row by row as
     half widths, become two trees of tiles. The stylesheet is also its own input. -->
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
                xmlns:t="urn:trees" exclude-result-prefixes="t">
  <xsl:output method="text"/>

  <t:tree left="0" top="1" crown="1" trunk="2" rows="4 5 6 6 6 6 5 4" stem="2" fruit="23 47 62 "/>
  <t:tree left="12" top="12" crown="2" trunk="1" rows="1 2 3 2 4 5 4 6 6" stem="2" fruit=""/>

  <xsl:template match="/">
    <xsl:call-template name="row"/>
  </xsl:template>

  <!-- XSLT has no loops: rows and tiles are counted by recursion -->
  <xsl:template name="row">
    <xsl:param name="y" select="0"/>
    <xsl:if test="$y &lt; 24">
      <xsl:call-template name="tile"><xsl:with-param name="y" select="$y"/></xsl:call-template>
      <xsl:text>&#10;</xsl:text>
      <xsl:call-template name="row"><xsl:with-param name="y" select="$y + 1"/></xsl:call-template>
    </xsl:if>
  </xsl:template>

  <xsl:template name="tile">
    <xsl:param name="y"/>
    <xsl:param name="x" select="0"/>
    <xsl:if test="$x &lt; 24">
      <xsl:variable name="ink">
        <xsl:for-each select="document('')/*/t:tree">
          <xsl:variable name="dx" select="($x - @left + 24) mod 24"/>
          <xsl:variable name="dy" select="($y - @top + 24) mod 24"/>
          <xsl:variable name="n" select="(string-length(@rows) + 1) div 2"/>
          <xsl:variable name="off" select="($dx - 5) * (1 - 2 * ($dx &lt; 5))"/>
          <xsl:choose>
            <xsl:when test="$dx &gt; 10"/>
            <xsl:when test="contains(@fruit, concat($dy, $dx, ' ')) and $dy &lt; 10">3</xsl:when>
            <xsl:when test="$dy &lt; $n and $off &lt; substring(@rows, 2 * $dy + 1, 1)">
              <xsl:value-of select="@crown"/>
            </xsl:when>
            <xsl:when test="$dy &gt;= $n and $dy &lt; $n + @stem and $off = 0">
              <xsl:value-of select="@trunk"/>
            </xsl:when>
            <xsl:when test="$dy = $n + @stem and $off &lt; 3">
              <xsl:value-of select="@trunk"/>
            </xsl:when>
          </xsl:choose>
        </xsl:for-each>
      </xsl:variable>
      <xsl:value-of select="substring(concat($ink, '0'), 1, 1)"/>
      <xsl:call-template name="tile">
        <xsl:with-param name="y" select="$y"/>
        <xsl:with-param name="x" select="$x + 1"/>
      </xsl:call-template>
    </xsl:if>
  </xsl:template>
</xsl:stylesheet>
