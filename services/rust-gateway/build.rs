fn main() {
    cc::Build::new()
        .cpp(true)
        .file("native/vortex_core.cpp")
        .include("native")
        .flag_if_supported("-std=c++17")
        .compile("vortex_core");
    println!("cargo:rustc-link-lib=dylib=stdc++");
    println!("cargo:rerun-if-changed=native/vortex_core.cpp");
    println!("cargo:rerun-if-changed=native/vortex_core.h");
}
