# Write a tiny project into $OUT and build there, offline.
export DOTNET_CLI_HOME="$OUT" NUGET_PACKAGES="$OUT/nuget" DOTNET_NOLOGO=1
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_SKIP_FIRST_TIME_EXPERIENCE=1
cat > "$OUT/paper.vbproj" <<XML
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net8.0</TargetFramework>
    <RootNamespace>Wallpaper</RootNamespace>
    <EnableDefaultCompileItems>false</EnableDefaultCompileItems>
    <UseSharedCompilation>false</UseSharedCompilation>
  </PropertyGroup>
  <ItemGroup><Compile Include="$PWD/paper.vb" /></ItemGroup>
</Project>
XML
dotnet build "$OUT/paper.vbproj" -c Release -o "$OUT/bin" -nodeReuse:false 1>&2 &&
  dotnet "$OUT/bin/paper.dll"
