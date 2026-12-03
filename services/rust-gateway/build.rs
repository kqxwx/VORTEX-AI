fn main() {
    cc::Build::new()
        .cpp(true)
        .file("../cpp-core/src/vortex_core.cpp")
        .include("../cpp-core/include")
        .flag_if_supported("-std=c++17")
        .compile("vortex_core");
    println!("cargo:rustc-link-lib=dylib=stdc++");
    println!("cargo:rerun-if-changed=../cpp-core/src/vortex_core.cpp");
    println!("cargo:rerun-if-changed=../cpp-core/include/vortex_core.h");
}
